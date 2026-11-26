"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { banco } from "@/lib/banco";
import { criarSessao, encerrarSessao } from "@/lib/sessao";

export type EstadoLogin = { erro?: string };

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MIN = 15;
const ERRO_GENERICO = "E-mail ou senha incorretos.";

export async function entrar(
  _estado: EstadoLogin,
  form: FormData
): Promise<EstadoLogin> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Preencha e-mail e senha." };

  const { data: u, error } = await banco()
    .from("usuarios")
    .select("id, senha_hash, ativo, tentativas_falhas, bloqueado_ate, sessao_versao")
    .eq("email", email)
    .maybeSingle();

  if (error) return { erro: "Não foi possível entrar agora. Tente de novo." };

  if (!u || !u.ativo) {
    // Gasta o mesmo tempo de uma conferência real: não entrega se o e-mail existe.
    await bcrypt.compare(senha, "$2b$12$C6UzMDM.H6dfI/f/IKcEeO0v8f6bYbSmgf8Mx0nHq9eMIG6CUwXdW");
    return { erro: ERRO_GENERICO };
  }

  if (u.bloqueado_ate && new Date(u.bloqueado_ate) > new Date()) {
    return {
      erro: `Muitas tentativas erradas. Tente de novo em ${BLOQUEIO_MIN} minutos ou peça a troca de senha ao master.`,
    };
  }

  const confere = await bcrypt.compare(senha, u.senha_hash);
  if (!confere) {
    const falhas = (u.tentativas_falhas ?? 0) + 1;
    await banco()
      .from("usuarios")
      .update({
        tentativas_falhas: falhas >= MAX_TENTATIVAS ? 0 : falhas,
        bloqueado_ate:
          falhas >= MAX_TENTATIVAS
            ? new Date(Date.now() + BLOQUEIO_MIN * 60_000).toISOString()
            : null,
      })
      .eq("id", u.id);
    return { erro: ERRO_GENERICO };
  }

  await banco()
    .from("usuarios")
    .update({
      tentativas_falhas: 0,
      bloqueado_ate: null,
      ultimo_acesso: new Date().toISOString(),
    })
    .eq("id", u.id);

  await criarSessao(u.id, u.sessao_versao);
  redirect("/");
}

export async function sair(): Promise<void> {
  await encerrarSessao();
  redirect("/login");
}
