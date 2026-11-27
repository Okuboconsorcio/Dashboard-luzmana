import "server-only";
import { banco } from "./banco";
import { lerVendas, type Venda } from "./planilha";

/**
 * Leads da captação própria da Luzmana (as LPs; schema leads_luzmana).
 * Leads e custos da agência antiga não entram (decisão do Nicolas, 27/11/2026).
 *
 * O período vale para os LEADS: as vendas mostradas são as daqueles leads,
 * mesmo que a venda tenha sido fechada depois.
 *
 * Venda ↔ lead: pela coluna ID da planilha (o ID do lead) e, se o ID não
 * bater, pelo telefone — só quando o lead chegou antes da venda.
 */

export type LeadsCampanhaDia = { dia: string; campanhaId: string; campanha: string; leads: number };

export type VendaDeLead = {
  campanhaId: string;
  data: string;
  cliente: string;
  operador: string;
  supervisao: string;
  credito: number;
  status: string;
  diaDoLead: string;
  porTelefone: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const onzeDigitos = (t: string) => t.replace(/\D/g, "").slice(-11);
const diaSp = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

export function validarPeriodo(inicio: string, fim: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fim)) return "Período inválido.";
  const dias = (new Date(fim).getTime() - new Date(inicio).getTime()) / 86400000;
  if (dias < 0 || dias > 400) return "Período inválido (máximo de 400 dias).";
  return null;
}

export async function leadsPorCampanhaDia(inicio: string, fim: string): Promise<LeadsCampanhaDia[]> {
  const { data, error } = await banco().rpc("leads_campanha_dia", { p_inicio: inicio, p_fim: fim });
  if (error) throw new Error(`Erro ao ler os leads: ${error.message}`);
  return ((data ?? []) as { dia: string; campanha_id: string; campanha_nome: string; leads: number }[]).map((l) => ({
    dia: l.dia,
    campanhaId: l.campanha_id,
    campanha: l.campanha_nome,
    leads: Number(l.leads),
  }));
}

/**
 * Vendas da planilha que vieram de leads da captação que chegaram no período.
 * Devolve também quando a planilha foi lida.
 */
export async function vendasDosLeads(
  inicio: string,
  fim: string
): Promise<{ vendas: VendaDeLead[]; lidaEm: number }> {
  const base = await lerVendas();
  const comChave = base.vendas.filter((v) => UUID.test(v.idLead) || onzeDigitos(v.telefone).length === 11);
  const ids = [...new Set(comChave.map((v) => v.idLead).filter((i) => UUID.test(i)))];
  const telefones = [...new Set(comChave.map((v) => onzeDigitos(v.telefone)).filter((t) => t.length === 11))];
  if (!ids.length && !telefones.length) return { vendas: [], lidaEm: base.lidaEm };

  const { data, error } = await banco().rpc("leads_das_vendas", { p_ids: ids, p_telefones: telefones });
  if (error) throw new Error(`Erro ao cruzar vendas e leads: ${error.message}`);
  const leads = (data ?? []) as { id: string; telefone: string; criado_em: string; campanha_id: string }[];

  const porId = new Map(leads.map((l) => [l.id, l]));
  const porTelefone = new Map<string, (typeof leads)[number][]>();
  for (const l of leads) {
    if (l.telefone.length !== 11) continue;
    porTelefone.set(l.telefone, [...(porTelefone.get(l.telefone) ?? []), l]);
  }

  const resultado: VendaDeLead[] = [];
  for (const v of comChave) {
    let lead = UUID.test(v.idLead) ? porId.get(v.idLead) : undefined;
    let porTel = false;
    if (!lead) {
      // O lead mais recente com o mesmo telefone que chegou até o dia da venda.
      lead = (porTelefone.get(onzeDigitos(v.telefone)) ?? [])
        .filter((l) => diaSp(l.criado_em) <= v.data)
        .sort((a, b) => b.criado_em.localeCompare(a.criado_em))[0];
      porTel = Boolean(lead);
    }
    if (!lead) continue;
    const diaDoLead = diaSp(lead.criado_em);
    if (diaDoLead < inicio || diaDoLead > fim) continue;
    resultado.push(venda(v, lead.campanha_id, diaDoLead, porTel));
  }
  resultado.sort((a, b) => b.data.localeCompare(a.data));
  return { vendas: resultado, lidaEm: base.lidaEm };
}

function venda(v: Venda, campanhaId: string, diaDoLead: string, porTelefone: boolean): VendaDeLead {
  return {
    campanhaId,
    data: v.data,
    cliente: v.cliente,
    operador: v.operador,
    supervisao: v.supervisao,
    credito: v.credito,
    status: v.status,
    diaDoLead,
    porTelefone,
  };
}

export type GastoCampanha = {
  campanhaId: string;
  nome: string;
  gasto: number;
  impressoes: number;
  cliques: number;
};

/** Gasto da Meta por campanha no período e por dia (da cópia em meta_insights_dia). */
export async function gastoDaMeta(inicio: string, fim: string) {
  const linhas: { data: string; campaign_id: string; campaign_nome: string | null; gasto: number; impressoes: number; cliques_link: number }[] = [];
  for (let pagina = 0; pagina < 50; pagina++) {
    const { data, error } = await banco()
      .from("meta_insights_dia")
      .select("data, campaign_id, campaign_nome, gasto, impressoes, cliques_link")
      .gte("data", inicio)
      .lte("data", fim)
      .order("data")
      .order("ad_id")
      .range(pagina * 1000, pagina * 1000 + 999);
    if (error) throw new Error(`Erro ao ler o gasto da Meta: ${error.message}`);
    linhas.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }

  const porCampanha = new Map<string, GastoCampanha>();
  const porDia = new Map<string, Map<string, number>>();
  for (const l of linhas) {
    const c = porCampanha.get(l.campaign_id) ?? {
      campanhaId: l.campaign_id,
      nome: l.campaign_nome ?? l.campaign_id,
      gasto: 0,
      impressoes: 0,
      cliques: 0,
    };
    c.gasto += Number(l.gasto);
    c.impressoes += Number(l.impressoes);
    c.cliques += Number(l.cliques_link);
    if (l.campaign_nome) c.nome = l.campaign_nome; // fica o nome mais recente
    porCampanha.set(l.campaign_id, c);
    const dia = porDia.get(l.data) ?? new Map<string, number>();
    dia.set(l.campaign_id, (dia.get(l.campaign_id) ?? 0) + Number(l.gasto));
    porDia.set(l.data, dia);
  }
  return { porCampanha: [...porCampanha.values()], porDia };
}

/** Campanhas que algum dia trouxeram lead (as outras ficam "fora da conta"). */
export async function campanhasComLead(): Promise<Set<string>> {
  const { data } = await banco().rpc("leads_campanha_dia", { p_inicio: "2026-11-01", p_fim: "2099-12-31" });
  return new Set(((data ?? []) as { campanha_id: string }[]).map((l) => l.campanha_id));
}

export type Aporte = { id: string; data: string; valor: number; observacao: string | null; origem: "META" | "MANUAL" };

export async function aportesDoPeriodo(inicio: string, fim: string): Promise<Aporte[]> {
  const { data, error } = await banco()
    .from("meta_aportes")
    .select("id, data, valor, observacao, origem")
    .gte("data", inicio)
    .lte("data", fim)
    .order("data", { ascending: false });
  if (error) throw new Error(`Erro ao ler os aportes: ${error.message}`);
  return (data ?? []).map((a) => ({ ...a, valor: Number(a.valor) })) as Aporte[];
}

/** Todos os dias de inicio a fim (AAAA-MM-DD). */
export function diasEntre(inicio: string, fim: string): string[] {
  const dias: string[] = [];
  const d = new Date(`${inicio}T12:00:00Z`);
  const ultimo = new Date(`${fim}T12:00:00Z`);
  while (d <= ultimo && dias.length < 401) {
    dias.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dias;
}
