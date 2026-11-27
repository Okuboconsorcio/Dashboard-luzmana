/**
 * Regras dos chamados — as mesmas do painel Streamlit (chamados_v2.py),
 * adaptadas aos logins do painel Luzmana: o "ADM" é o login master.
 *
 * Este arquivo não tem nada de servidor: as telas também usam as constantes.
 */

export const TIPOS_SOLICITACAO = [
  "CORREÇÃO CADASTRAL DE CONSORCIADO",
  "CORREÇÃO DE INFORMAÇÕES DE VENDA",
  "PENDÊNCIA DE DOCUMENTO DE CONSORCIADO",
  "PENDÊNCIA DE AUDITORIA",
  "CANCELAMENTO DE CONSORCIADO",
  "INCONSISTÊNCIA NA VENDA",
  "ARQUIVO DE TRATATIVA DE VENDA",
  "ASSINATURA DE PROPOSTA DE VENDA",
  "OUTROS",
] as const;

/** Prioridade → prazo em dias corridos a partir da definição. */
export const PRIORIDADES: Record<string, number> = {
  URGENTE: 1,
  ALTA: 2,
  MÉDIA: 4,
  BAIXA: 6,
};

export const STATUS_OPCOES = [
  "ABERTO",
  "EM ANÁLISE",
  "AGUARDANDO RESPOSTA",
  "RESOLVIDO",
  "ENCERRADO",
  "CANCELADO",
] as const;

export const STATUS_FINALIZADOS = ["RESOLVIDO", "ENCERRADO", "CANCELADO"];

/** Limite de anexos por mensagem (a Vercel aceita até 4,5 MB por envio). */
export const LIMITE_ANEXOS_BYTES = 4 * 1024 * 1024;

export type Chamado = {
  id: number;
  criado_em: string;
  criado_por_id: string | null;
  criado_por_nome: string;
  tipo: string;
  descricao: string;
  status: string;
  prioridade: string | null;
  prazo_limite: string | null;
  destino_adm: boolean;
  destino_usuario_id: string | null;
  destino_nome: string | null;
  vez_adm: boolean;
  vez_usuario_id: string | null;
  contrato: string | null;
  cliente_nome: string | null;
  cliente_cpf: string | null;
  credito: number | null;
  supervisao: string | null;
  operador: string | null;
  data_venda: string | null;
  ultima_mensagem: string | null;
  atualizado_em: string;
  finalizado_em: string | null;
};

export const COLUNAS_CHAMADO =
  "id, criado_em, criado_por_id, criado_por_nome, tipo, descricao, status, prioridade, prazo_limite, destino_adm, destino_usuario_id, destino_nome, vez_adm, vez_usuario_id, contrato, cliente_nome, cliente_cpf, credito, supervisao, operador, data_venda, ultima_mensagem, atualizado_em, finalizado_em";

/** Quem está olhando: o suficiente para as regras abaixo. */
export type Quem = { id: string; ehAdm: boolean };

export function finalizado(c: Pick<Chamado, "status">): boolean {
  return STATUS_FINALIZADOS.includes(c.status);
}

/** Aberto e com o prazo vencido. Calculado na hora, não gravado. */
export function atrasado(c: Pick<Chamado, "status" | "prazo_limite">, agora = new Date()): boolean {
  return !finalizado(c) && !!c.prazo_limite && new Date(c.prazo_limite) < agora;
}

/** O status que a tela mostra: ATRASADO passa na frente quando o prazo venceu. */
export function statusExibido(c: Pick<Chamado, "status" | "prazo_limite">): string {
  return atrasado(c) ? "ATRASADO" : c.status;
}

/** O master vê todos; os demais, os que abriram, receberam ou estão na vez deles. */
export function podeVer(c: Chamado, q: Quem): boolean {
  return (
    q.ehAdm ||
    c.criado_por_id === q.id ||
    c.destino_usuario_id === q.id ||
    c.vez_usuario_id === q.id
  );
}

/** É a vez desta pessoa responder? */
export function minhaVez(c: Chamado, q: Quem): boolean {
  if (finalizado(c)) return false;
  return c.vez_usuario_id === q.id || (c.vez_adm && q.ehAdm);
}

/** Nome de quem tem a vez, para as listas. */
export function aguardandoQuem(c: Chamado): string {
  if (finalizado(c)) return "—";
  if (c.vez_adm) return "ADM (master)";
  if (c.vez_usuario_id === c.criado_por_id) return c.criado_por_nome;
  return c.destino_nome ?? "—";
}

export function prazoPara(prioridade: string, base = new Date()): string | null {
  const dias = PRIORIDADES[prioridade];
  if (!dias) return null;
  return new Date(base.getTime() + dias * 24 * 3600 * 1000).toISOString();
}
