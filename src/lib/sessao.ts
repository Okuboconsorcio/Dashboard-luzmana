import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { banco } from "./banco";
import { ehGestor, type TipoUsuario } from "./tipos";

/**
 * Sessão do painel.
 *
 * O login não usa o Supabase Auth de propósito: o projeto portal-okubo já guarda
 * os logins do Polaris, e misturar as duas bases faria a troca de senha de um
 * sistema mexer no outro. Aqui a senha fica em painel_luzmana.usuarios (hash
 * bcrypt) e a sessão é um cookie assinado (JWT HS256, chave SESSAO_SEGREDO).
 *
 * O cookie leva só o id e a "versão" da sessão. A cada tela o usuário é relido
 * do banco: desativar alguém ou trocar a senha derruba a sessão na hora.
 */

export const COOKIE_SESSAO = "painel_luzmana_sessao";
const DURACAO_HORAS = 12;

function chave(): Uint8Array {
  const segredo = process.env.SESSAO_SEGREDO;
  if (!segredo || segredo.length < 32) {
    throw new Error(
      "SESSAO_SEGREDO ausente ou curto (mínimo 32 caracteres) nas variáveis de ambiente."
    );
  }
  return new TextEncoder().encode(segredo);
}

export async function criarSessao(id: string, versao: number): Promise<void> {
  const expira = new Date(Date.now() + DURACAO_HORAS * 3600 * 1000);
  const token = await new SignJWT({ v: versao })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(id)
    .setIssuedAt()
    .setExpirationTime(expira)
    .sign(chave());

  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expira,
  });
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(COOKIE_SESSAO);
}

export type Sessao = {
  id: string;
  nome: string;
  email: string;
  tipo: TipoUsuario;
  /** Como a supervisora aparece na coluna SUPERVISÃO da planilha. */
  nomePlanilha: string | null;
  gestor: boolean;
};

/** Lê e confere a sessão. `cache` faz layout e página dividirem a mesma leitura. */
export const lerSessao = cache(async (): Promise<Sessao | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;

  let id: string;
  let versao: number;
  try {
    const { payload } = await jwtVerify(token, chave(), {
      algorithms: ["HS256"],
    });
    id = String(payload.sub ?? "");
    versao = Number(payload.v ?? 0);
  } catch {
    return null;
  }
  if (!id) return null;

  const { data } = await banco()
    .from("usuarios")
    .select("id, nome, email, tipo, nome_planilha, ativo, sessao_versao")
    .eq("id", id)
    .maybeSingle();

  if (!data || !data.ativo || data.sessao_versao !== versao) return null;

  return {
    id: data.id,
    nome: data.nome,
    email: data.email,
    tipo: data.tipo as TipoUsuario,
    nomePlanilha: data.nome_planilha,
    gestor: ehGestor(data.tipo),
  };
});

/** Para telas: sem sessão vai para o login. */
export async function exigirSessao(): Promise<Sessao> {
  const s = await lerSessao();
  if (!s) redirect("/login");
  return s;
}

/** Para telas e actions de master/diretoria. */
export async function exigirGestor(): Promise<Sessao> {
  const s = await exigirSessao();
  if (!s.gestor) redirect("/");
  return s;
}
