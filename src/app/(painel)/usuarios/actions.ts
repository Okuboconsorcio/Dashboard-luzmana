"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { banco } from "@/lib/banco";
import { exigirGestor, type Sessao } from "@/lib/sessao";
import type { TipoUsuario } from "@/lib/tipos";
import { limpar } from "@/lib/texto";

export type Estado = { erro?: string; ok?: string };

const TIPOS_VALIDOS: TipoUsuario[] = ["master", "diretoria", "supervisao"];
const SENHA_MINIMA = 10;
const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Só o master mexe em login master (criar, editar, trocar senha, excluir). */
function podeMexer(s: Sessao, tipoAlvo: string): boolean {
  return s.tipo === "master" || tipoAlvo !== "master";
}

async function tipoAtual(id: string): Promise<string | null> {
  const { data } = await banco().from("usuarios").select("tipo").eq("id", id).maybeSingle();
  return data?.tipo ?? null;
}

function lerCampos(form: FormData) {
  const tipo = String(form.get("tipo") ?? "") as TipoUsuario;
  return {
    nome: limpar(String(form.get("nome") ?? "")),
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    tipo,
    nome_planilha:
      tipo === "supervisao" ? limpar(String(form.get("nome_planilha") ?? "")).toUpperCase() || null : null,
  };
}

function validar(c: ReturnType<typeof lerCampos>): string | null {
  if (!c.nome) return "Preencha o nome.";
  if (!EMAIL_OK.test(c.email)) return "E-mail inválido.";
  if (!TIPOS_VALIDOS.includes(c.tipo)) return "Escolha o tipo de usuário.";
  if (c.tipo === "supervisao" && !c.nome_planilha)
    return "Para Supervisão, informe o nome como aparece na coluna SUPERVISÃO da planilha.";
  return null;
}

export async function criarUsuario(_e: Estado, form: FormData): Promise<Estado> {
  const s = await exigirGestor();
  const c = lerCampos(form);
  const senha = String(form.get("senha") ?? "");

  const erro = validar(c);
  if (erro) return { erro };
  if (!podeMexer(s, c.tipo)) return { erro: "Só o master pode criar outro master." };
  if (senha.length < SENHA_MINIMA) return { erro: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` };

  const senha_hash = await bcrypt.hash(senha, 12);
  const { error } = await banco().from("usuarios").insert({ ...c, senha_hash });
  if (error) {
    if (error.code === "23505") return { erro: "Já existe um usuário com esse e-mail." };
    return { erro: "Não foi possível criar o usuário." };
  }
  revalidatePath("/usuarios");
  return { ok: `Acesso de ${c.nome} criado.` };
}

export async function editarUsuario(_e: Estado, form: FormData): Promise<Estado> {
  const s = await exigirGestor();
  const id = String(form.get("id") ?? "");
  const c = lerCampos(form);
  const ativo = form.get("ativo") === "on";

  const erro = validar(c);
  if (erro) return { erro };

  const atual = await tipoAtual(id);
  if (!atual) return { erro: "Usuário não encontrado." };
  if (!podeMexer(s, atual) || !podeMexer(s, c.tipo)) return { erro: "Só o master pode alterar um master." };
  if (id === s.id && (c.tipo !== s.tipo || !ativo))
    return { erro: "Você não pode mudar o seu próprio tipo nem se desativar." };

  // Supervisora que vira outro tipo deixaria a equipe órfã.
  if (atual === "supervisao" && c.tipo !== "supervisao") {
    const { count } = await banco()
      .from("vendedores")
      .select("id", { count: "exact", head: true })
      .eq("supervisora_id", id);
    if (count) return { erro: "Esta supervisora tem vendedores. Passe a equipe para outra supervisora antes." };
  }

  const mudancas: Record<string, unknown> = { ...c, ativo, atualizado_em: new Date().toISOString() };
  const { data: antes } = await banco().from("usuarios").select("ativo, sessao_versao").eq("id", id).single();
  if (antes && antes.ativo && !ativo) mudancas.sessao_versao = antes.sessao_versao + 1;

  const { error } = await banco().from("usuarios").update(mudancas).eq("id", id);
  if (error) {
    if (error.code === "23505") return { erro: "Já existe um usuário com esse e-mail." };
    return { erro: "Não foi possível salvar." };
  }
  revalidatePath("/usuarios");
  return { ok: "Alterações salvas." };
}

export async function trocarSenha(_e: Estado, form: FormData): Promise<Estado> {
  const s = await exigirGestor();
  const id = String(form.get("id") ?? "");
  const senha = String(form.get("senha") ?? "");
  if (senha.length < SENHA_MINIMA) return { erro: `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.` };

  const atual = await tipoAtual(id);
  if (!atual) return { erro: "Usuário não encontrado." };
  if (!podeMexer(s, atual)) return { erro: "Só o master pode trocar a senha de um master." };

  const { data: u } = await banco().from("usuarios").select("sessao_versao").eq("id", id).single();
  const { error } = await banco()
    .from("usuarios")
    .update({
      senha_hash: await bcrypt.hash(senha, 12),
      // Derruba as sessões abertas com a senha antiga (inclusive a própria, se for o caso).
      sessao_versao: (u?.sessao_versao ?? 1) + 1,
      tentativas_falhas: 0,
      bloqueado_ate: null,
      atualizado_em: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) return { erro: "Não foi possível trocar a senha." };
  revalidatePath("/usuarios");
  return { ok: id === s.id ? "Senha trocada. Entre de novo com a senha nova." : "Senha trocada." };
}

export async function excluirUsuario(id: string): Promise<Estado> {
  const s = await exigirGestor();
  if (id === s.id) return { erro: "Você não pode excluir o próprio acesso." };
  const atual = await tipoAtual(id);
  if (!atual) return { erro: "Usuário não encontrado." };
  if (!podeMexer(s, atual)) return { erro: "Só o master pode excluir um master." };

  const { error } = await banco().from("usuarios").delete().eq("id", id);
  if (error) {
    if (error.code === "23503")
      return { erro: "Esta supervisora tem vendedores na equipe. Passe ou remova os vendedores em Equipes antes." };
    return { erro: "Não foi possível excluir." };
  }
  revalidatePath("/usuarios");
  revalidatePath("/equipes");
  return { ok: "Usuário excluído." };
}
