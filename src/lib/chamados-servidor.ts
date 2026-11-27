import "server-only";
import { banco } from "./banco";
import { COLUNAS_CHAMADO, finalizado, minhaVez, type Chamado, type Quem } from "./chamados";
import type { Sessao } from "./sessao";

export const BUCKET_ANEXOS = "painel-luzmana-chamados";

/** No painel Luzmana, o "ADM" dos chamados é o login master. */
export function quem(s: Sessao): Quem {
  return { id: s.id, ehAdm: s.tipo === "master" };
}

function normalizar(c: Record<string, unknown>): Chamado {
  return { ...(c as Chamado), credito: c.credito === null ? null : Number(c.credito) };
}

/** Todos os chamados que a pessoa pode ver (master: todos). */
export async function chamadosVisiveis(s: Sessao): Promise<Chamado[]> {
  const q = quem(s);
  let consulta = banco()
    .from("chamados")
    .select(COLUNAS_CHAMADO)
    .order("atualizado_em", { ascending: false })
    .limit(2000);
  if (!q.ehAdm) {
    consulta = consulta.or(
      `criado_por_id.eq.${s.id},destino_usuario_id.eq.${s.id},vez_usuario_id.eq.${s.id}`
    );
  }
  const { data, error } = await consulta;
  if (error) throw new Error(`Erro ao ler os chamados: ${error.message}`);
  return (data ?? []).map(normalizar);
}

export async function chamadoPorId(id: number): Promise<Chamado | null> {
  const { data } = await banco().from("chamados").select(COLUNAS_CHAMADO).eq("id", id).maybeSingle();
  return data ? normalizar(data) : null;
}

/** Quantos chamados abertos estão esperando resposta desta pessoa (badge do menu). */
export async function contarMinhaVez(s: Sessao): Promise<number> {
  const q = quem(s);
  let consulta = banco()
    .from("chamados")
    .select("id, status, vez_adm, vez_usuario_id")
    .not("status", "in", '("RESOLVIDO","ENCERRADO","CANCELADO")');
  consulta = q.ehAdm
    ? consulta.or(`vez_adm.eq.true,vez_usuario_id.eq.${s.id}`)
    : consulta.eq("vez_usuario_id", s.id);
  const { data } = await consulta;
  return (data ?? []).filter((c) => !finalizado(c as Chamado) && minhaVez(c as Chamado, q)).length;
}

/**
 * E-mails de quem participa do chamado, menos quem acabou de agir.
 *
 * Regra do Nicolas (27/11/2026): só as pessoas envolvidas recebem aviso.
 * Envolvidos = quem abriu + o destinatário. Quando o destino é o ADM, os
 * masters só entram enquanto nenhum deles respondeu; depois, fica só o master
 * que já participou da conversa.
 */
export async function emailsEnvolvidos(
  c: Pick<Chamado, "id" | "criado_por_id" | "destino_adm" | "destino_usuario_id">,
  autorId: string
): Promise<string[]> {
  const ids = new Set<string>();
  if (c.criado_por_id) ids.add(c.criado_por_id);
  if (c.destino_usuario_id) ids.add(c.destino_usuario_id);

  if (c.destino_adm) {
    const [{ data: masters }, { data: autores }] = await Promise.all([
      banco().from("usuarios").select("id").eq("tipo", "master").eq("ativo", true),
      banco().from("chamados_mensagens").select("autor_id").eq("chamado_id", c.id),
    ]);
    const idsMaster = new Set((masters ?? []).map((m) => m.id));
    const mastersQueResponderam = (autores ?? [])
      .map((m) => m.autor_id)
      .filter((id): id is string => !!id && idsMaster.has(id) && id !== c.criado_por_id);
    const alvo = mastersQueResponderam.length > 0 ? mastersQueResponderam : [...idsMaster];
    for (const id of alvo) ids.add(id);
  }

  ids.delete(autorId);
  if (ids.size === 0) return [];

  const { data } = await banco().from("usuarios").select("email").eq("ativo", true).in("id", [...ids]);
  return [...new Set((data ?? []).map((u) => u.email).filter(Boolean))];
}

/** Pessoas para quem dá para mandar chamado (logins ativos, menos você). */
export async function destinatarios(s: Sessao): Promise<{ id: string; nome: string; tipo: string }[]> {
  const { data } = await banco()
    .from("usuarios")
    .select("id, nome, tipo")
    .eq("ativo", true)
    .neq("id", s.id)
    .order("nome");
  return data ?? [];
}
