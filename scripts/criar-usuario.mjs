// Cria (ou redefine a senha de) um login do painel direto no banco.
// Serve para o PRIMEIRO master — depois disso, use a tela Usuários.
//
//   npm run criar-usuario
//
// Lê SUPABASE_URL e SUPABASE_SECRET_KEY do .env.local. A senha é digitada aqui
// e não aparece na tela nem fica salva em lugar nenhum (só o hash bcrypt).

import { createInterface } from "node:readline";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const chave = process.env.SUPABASE_SECRET_KEY;
if (!url || !chave) {
  console.error("Faltam SUPABASE_URL e SUPABASE_SECRET_KEY no .env.local.");
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const perguntar = (q) => new Promise((r) => rl.question(q, r));

function perguntarSenha(q) {
  return new Promise((resolve) => {
    const escrever = rl._writeToOutput;
    rl._writeToOutput = (s) => {
      if (s.includes(q)) escrever.call(rl, s);
      else escrever.call(rl, "*".repeat(s.length > 2 ? 0 : s.length));
    };
    rl.question(q, (resposta) => {
      rl._writeToOutput = escrever;
      process.stdout.write("\n");
      resolve(resposta);
    });
  });
}

const nome = (await perguntar("Nome: ")).trim();
const email = (await perguntar("E-mail (login): ")).trim().toLowerCase();
const tipo = ((await perguntar("Tipo [master/diretoria/supervisao] (master): ")).trim() || "master").toLowerCase();
let nome_planilha = null;
if (tipo === "supervisao") {
  nome_planilha = (await perguntar("Nome na coluna SUPERVISÃO da planilha: ")).trim().toUpperCase();
}
const senha = await perguntarSenha("Senha (mín. 10 caracteres): ");
const confirma = await perguntarSenha("Repita a senha: ");
rl.close();

if (!nome || !email.includes("@")) {
  console.error("Nome ou e-mail inválido.");
  process.exit(1);
}
if (!["master", "diretoria", "supervisao"].includes(tipo)) {
  console.error("Tipo inválido.");
  process.exit(1);
}
if (senha.length < 10 || senha !== confirma) {
  console.error("Senha curta ou as duas não conferem.");
  process.exit(1);
}

const banco = createClient(url, chave, {
  db: { schema: "painel_luzmana" },
  auth: { persistSession: false },
});
const senha_hash = await bcrypt.hash(senha, 12);

const { data: existe } = await banco.from("usuarios").select("id, sessao_versao").eq("email", email).maybeSingle();
const { error } = existe
  ? await banco
      .from("usuarios")
      .update({ nome, tipo, nome_planilha, senha_hash, ativo: true, sessao_versao: existe.sessao_versao + 1 })
      .eq("id", existe.id)
  : await banco.from("usuarios").insert({ nome, email, tipo, nome_planilha, senha_hash });

if (error) {
  console.error("Erro ao gravar:", error.message);
  process.exit(1);
}
console.log(existe ? `Login ${email} atualizado.` : `Login ${email} criado como ${tipo}.`);
