import "server-only";
import { banco } from "./banco";
import { hojeIso } from "./ciclos";

/**
 * Leitura da conta de anúncios da Luzmana na Meta ("Luzmana - Anuncios").
 *
 * Na Meta é SOMENTE LEITURA: o painel só pergunta quanto foi gasto (por
 * anúncio e por dia) e quais aportes entraram na conta, e guarda uma cópia em
 * painel_luzmana.meta_insights_dia e painel_luzmana.meta_aportes.
 *
 * Roda quando alguém abre Leads › Custos e resultados, no máximo a cada 15
 * minutos. Se a Meta falhar ou demorar, a tela abre com o que já está gravado.
 *
 * Variáveis (Vercel):
 *   META_ADS_TOKEN      token de usuário do sistema do portfólio Luzmana, com ads_read
 *   META_AD_ACCOUNT_ID  opcional; padrão 1649962496930581 (Luzmana - Anuncios)
 *   META_API_VERSION    opcional; padrão v25.0
 */

const CONTA_PADRAO = "1649962496930581";
/** A captação própria da Luzmana começou em 18/11/2026. */
const INICIO_CAPTACAO = "2026-11-18";
const INTERVALO_MIN = 15;

export type EstadoMeta = {
  ligada: boolean;
  /** Quando a cópia do gasto foi atualizada pela última vez. */
  atualizadoEm: string | null;
  /** Erro da última tentativa (sem dados sensíveis). */
  erro: string | null;
};

function config() {
  const limpo = (v?: string) => v?.trim().replace(/^["']|["']$/g, "") || "";
  const token = limpo(process.env.META_ADS_TOKEN);
  let conta = limpo(process.env.META_AD_ACCOUNT_ID) || CONTA_PADRAO;
  if (!conta.startsWith("act_")) conta = `act_${conta}`;
  const versao = limpo(process.env.META_API_VERSION) || "v25.0";
  return { token, conta, versao };
}

type RespostaMeta = { data?: Record<string, unknown>[]; paging?: { next?: string }; error?: { message?: string } };

/** Lê todas as páginas de uma consulta da Meta. Nunca devolve o token no erro. */
async function todasAsPaginas(url: string, sinal: AbortSignal, maxPaginas = 40) {
  const itens: Record<string, unknown>[] = [];
  let proxima: string | null = url;
  for (let n = 0; proxima && n < maxPaginas; n++) {
    const r: Response = await fetch(proxima, { signal: sinal, cache: "no-store" });
    const j = (await r.json().catch(() => ({}))) as RespostaMeta;
    if (!r.ok || j.error) throw new Error(j.error?.message ?? `a Meta respondeu ${r.status}`);
    itens.push(...(j.data ?? []));
    proxima = j.paging?.next ?? null;
  }
  return itens;
}

const num = (v: unknown) => (v === undefined || v === null || v === "" ? 0 : Number(v) || 0);
const acao = (acoes: unknown, tipo: string) =>
  num((Array.isArray(acoes) ? acoes : []).find((a: { action_type?: string }) => a?.action_type === tipo)?.value);

function menosDias(iso: string, dias: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}

async function registrar(chave: string, ok: boolean, detalhe: string | null) {
  await banco()
    .from("meta_sincronizacao")
    .upsert({ chave, rodou_em: new Date().toISOString(), ok, detalhe });
}

/** Copia o gasto (por anúncio e por dia) dos últimos dias. */
async function copiarGasto(sinal: AbortSignal) {
  const { token, conta, versao } = config();
  const { count } = await banco().from("meta_insights_dia").select("ad_id", { count: "exact", head: true });
  const hoje = hojeIso();
  // Primeira vez: desde o começo da captação. Depois: os últimos 7 dias
  // (a Meta ainda ajusta o gasto de dias recentes).
  const desde = count ? menosDias(hoje, 6) : INICIO_CAPTACAO;

  const params = new URLSearchParams({
    level: "ad",
    time_increment: "1",
    time_range: JSON.stringify({ since: desde, until: hoje }),
    fields: "date_start,campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,spend,impressions,reach,inline_link_clicks,actions",
    limit: "500",
    access_token: token,
  });
  const itens = await todasAsPaginas(`https://graph.facebook.com/${versao}/${conta}/insights?${params}`, sinal);
  const agora = new Date().toISOString();
  const linhas = itens.map((x) => ({
    data: String(x.date_start),
    ad_id: String(x.ad_id),
    ad_nome: (x.ad_name as string) ?? null,
    adset_id: (x.adset_id as string) ?? null,
    adset_nome: (x.adset_name as string) ?? null,
    campaign_id: String(x.campaign_id),
    campaign_nome: (x.campaign_name as string) ?? null,
    gasto: num(x.spend),
    impressoes: Math.round(num(x.impressions)),
    alcance: Math.round(num(x.reach)),
    cliques_link: Math.round(num(x.inline_link_clicks)),
    leads_meta: Math.round(acao(x.actions, "offsite_conversion.fb_pixel_lead")),
    atualizado_em: agora,
  }));
  if (linhas.length) {
    const { error } = await banco().from("meta_insights_dia").upsert(linhas, { onConflict: "data,ad_id" });
    if (error) throw new Error(`não consegui gravar o gasto: ${error.message}`);
  }
}

/** Copia os aportes ("Quantia adicionada ao saldo") do histórico da conta. */
async function copiarAportes(sinal: AbortSignal) {
  const { token, conta, versao } = config();
  const { count } = await banco()
    .from("meta_aportes")
    .select("id", { count: "exact", head: true })
    .eq("origem", "META");
  const desde = count ? menosDias(hojeIso(), 60) : INICIO_CAPTACAO;
  const since = Math.floor(new Date(`${desde}T00:00:00-03:00`).getTime() / 1000);

  const itens = await todasAsPaginas(
    `https://graph.facebook.com/${versao}/${conta}/activities?fields=event_type,event_time,extra_data&since=${since}&limit=200&access_token=${encodeURIComponent(token)}`,
    sinal
  );

  const aportes: { data: string; valor: number; observacao: string; origem: "META"; id_meta: string }[] = [];
  for (const a of itens) {
    if (a.event_type !== "funding_event_successful") continue;
    let extra = a.extra_data as { amount?: unknown; currency?: string } | string | undefined;
    try {
      extra = typeof extra === "string" ? JSON.parse(extra) : extra;
    } catch {
      continue;
    }
    const e = extra as { amount?: unknown; currency?: string } | undefined;
    const centavos = num(e?.amount);
    if (!(centavos > 0) || (e?.currency && e.currency !== "BRL")) continue;
    const quando = String(a.event_time);
    aportes.push({
      data: new Date(quando).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }),
      valor: centavos / 100,
      observacao: "Lido na conta da Meta",
      origem: "META",
      id_meta: `${quando}|${centavos}`,
    });
  }
  if (aportes.length) {
    const { error } = await banco()
      .from("meta_aportes")
      .upsert(aportes, { onConflict: "id_meta", ignoreDuplicates: true });
    if (error) throw new Error(`não consegui gravar os aportes: ${error.message}`);
  }
}

/**
 * Atualiza a cópia da Meta se a última leitura tiver mais de 15 minutos.
 * Nunca derruba a tela: devolve o estado e o erro, se houver.
 */
export async function atualizarDaMeta(forcar = false): Promise<EstadoMeta> {
  const { token } = config();
  const estado = async (erro: string | null): Promise<EstadoMeta> => {
    const { data } = await banco()
      .from("meta_sincronizacao")
      .select("rodou_em, ok")
      .eq("chave", "insights")
      .maybeSingle();
    const { data: ultimo } = await banco()
      .from("meta_insights_dia")
      .select("atualizado_em")
      .order("atualizado_em", { ascending: false })
      .limit(1)
      .maybeSingle();
    return {
      ligada: Boolean(token),
      atualizadoEm: ultimo?.atualizado_em ?? (data?.ok ? data.rodou_em : null),
      erro,
    };
  };

  if (!token) return estado(null);

  const { data: ultima } = await banco()
    .from("meta_sincronizacao")
    .select("rodou_em, ok, detalhe")
    .eq("chave", "insights")
    .maybeSingle();
  const minutos = ultima ? (Date.now() - new Date(ultima.rodou_em).getTime()) / 60000 : Infinity;
  if (!forcar && minutos < INTERVALO_MIN) return estado(ultima?.ok ? null : (ultima?.detalhe ?? null));

  const sinal = AbortSignal.timeout(9000);
  let erro: string | null = null;
  try {
    await copiarGasto(sinal);
    await registrar("insights", true, null);
  } catch (e) {
    erro = `Não consegui ler o gasto na Meta: ${(e as Error).message}`;
    await registrar("insights", false, erro);
  }
  try {
    await copiarAportes(sinal);
    await registrar("aportes", true, null);
  } catch (e) {
    await registrar("aportes", false, (e as Error).message);
  }
  return estado(erro);
}
