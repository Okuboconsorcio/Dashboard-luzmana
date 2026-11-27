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

/** E-mails de quem deve ser avisado: a pessoa da vez, ou todos os masters ativos. */
export async function emailsDaVez(c: Pick<Chamado, "vez_adm" | "vez_usuario_id">): Promise<string[]> {
  const consulta = banco().from("usuarios").select("email").eq("ativo", true);
  const { data } = c.vez_adm
    ? await consulta.eq("tipo", "master")
    : c.vez_usuario_id
      ? await consulta.eq("id", c.vez_usuario_id)
      : { data: [] };
  return (data ?? []).map((u) => u.email).filter(Boolean);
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
