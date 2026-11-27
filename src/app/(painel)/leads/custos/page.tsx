import { exigirGestor } from "@/lib/sessao";
import { dataBr, dataHoraBr, numero } from "@/lib/formato";
import { VALOR_DA_COTA } from "@/lib/formato";
import { atualizarDaMeta } from "@/lib/meta";
import {
  aportesDoPeriodo,
  campanhasComLead,
  diasEntre,
  gastoDaMeta,
  leadsPorCampanhaDia,
  validarPeriodo,
  vendasDosLeads,
  type Aporte,
  type VendaDeLead,
} from "@/lib/leads";
import BotaoAtualizar from "@/components/botao-atualizar";
import FiltroDatas from "../filtro-datas";
import { atalhos, lerPeriodo } from "../periodo";
import { Barra, brl, corDaSerie, GraficoLinhas, Indicador, Legenda, nomeCurto, pct } from "../pecas";
import Aportes from "./aportes";

export const metadata = { title: "Leads — Custos e resultados" };

type Linha = {
  id: string;
  nome: string;
  gasto: number;
  cliques: number;
  leads: number;
  vendas: number;
  ativas: number;
  credito: number;
};

/**
 * Leads › Custos e resultados (igual ao do Polaris, só com a captação própria
 * da Luzmana): quanto foi gasto na Meta, quantos leads e vendas cada campanha
 * trouxe. O período vale para os LEADS (e para o gasto daqueles dias).
 *
 * Diferença do Polaris: a Luzmana não tem o valor da comissão no painel, então
 * no lugar de "comissão ÷ gasto" ficam o custo por venda e o custo por cota.
 */
export default async function CustosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const s = await exigirGestor();
  const { inicio, fim, hoje } = lerPeriodo(await searchParams, 30);

  const meta = await atualizarDaMeta();

  let erro = validarPeriodo(inicio, fim);
  let erroPlanilha: string | null = null;
  let linhasLeads: Awaited<ReturnType<typeof leadsPorCampanhaDia>> = [];
  let gasto: Awaited<ReturnType<typeof gastoDaMeta>> = { porCampanha: [], porDia: new Map() };
  let comLead = new Set<string>();
  let aportes: Aporte[] = [];
  let vendas: VendaDeLead[] = [];
  let lidaEm: number | undefined;

  if (!erro) {
    try {
      [linhasLeads, gasto, comLead, aportes] = await Promise.all([
        leadsPorCampanhaDia(inicio, fim),
        gastoDaMeta(inicio, fim),
        campanhasComLead(),
        aportesDoPeriodo(inicio, fim),
      ]);
    } catch (e) {
      erro = (e as Error).message;
    }
    try {
      const r = await vendasDosLeads(inicio, fim);
      vendas = r.vendas;
      lidaEm = r.lidaEm;
    } catch (e) {
      erroPlanilha = (e as Error).message;
    }
  }

  // ─── Junta leads, gasto e vendas por campanha ─────────────────────────────
  const mapa = new Map<string, Linha>();
  const linha = (id: string, nome: string) => {
    const atual = mapa.get(id) ?? { id, nome, gasto: 0, cliques: 0, leads: 0, vendas: 0, ativas: 0, credito: 0 };
    mapa.set(id, atual);
    return atual;
  };
  for (const l of linhasLeads) linha(l.campanhaId, nomeCurto(l.campanha)).leads += l.leads;
  let foraDaConta = 0;
  for (const g of gasto.porCampanha) {
    if (!comLead.has(g.campanhaId)) {
      foraDaConta += g.gasto; // campanha que nunca trouxe lead (post impulsionado etc.)
      continue;
    }
    const l = linha(g.campanhaId, nomeCurto(g.nome));
    l.nome = nomeCurto(g.nome); // o nome da Meta é o mais atual
    l.gasto += g.gasto;
    l.cliques += g.cliques;
  }
  for (const v of vendas) {
    const l = linha(v.campanhaId, mapa.get(v.campanhaId)?.nome ?? "—");
    l.vendas += 1;
    l.credito += v.credito;
    if (v.status === "ATIVO") l.ativas += 1;
  }
  const cs = [...mapa.values()].sort((a, b) => b.gasto - a.gasto || b.leads - a.leads);

  const soma = (k: keyof Omit<Linha, "id" | "nome">) => cs.reduce((t, c) => t + c[k], 0);
  const totalGasto = soma("gasto");
  const totalLeads = soma("leads");
  const totalVendas = soma("vendas");
  const totalCredito = soma("credito");
  const totalCliques = soma("cliques");
  const totalAportes = aportes.reduce((t, a) => t + a.valor, 0);
  const cotasVendidas = totalCredito / VALOR_DA_COTA;

  // Ranking só com campanhas de 100 leads ou mais (amostra pequena engana).
  const ranking = cs
    .filter((c) => c.leads >= 100)
    .map((c) => ({ ...c, taxa: c.vendas / c.leads }))
    .sort((a, b) => b.taxa - a.taxa);
  const maiorGasto = Math.max(1, ...cs.map((c) => c.gasto));
  const maiorLeads = Math.max(1, ...cs.map((c) => c.leads));
  const comVenda = cs.filter((c) => c.vendas > 0).sort((a, b) => b.vendas - a.vendas);
  const maiorVendas = Math.max(1, ...comVenda.map((c) => c.vendas));
  const dias = diasEntre(inicio, fim);
  const comGasto = cs.filter((c) => c.gasto > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-cinza">
          Leads de <strong className="text-tinta">{dataBr(inicio)}</strong> a{" "}
          <strong className="text-tinta">{dataBr(fim)}</strong>
          {meta.atualizadoEm && <> · gasto da Meta atualizado em {dataHoraBr(meta.atualizadoEm)}</>}
        </p>
        {lidaEm !== undefined && <BotaoAtualizar lidaEm={lidaEm} />}
      </div>

      <FiltroDatas
        caminho="/leads/custos"
        inicio={inicio}
        fim={fim}
        hoje={hoje}
        atalhos={atalhos(hoje)}
        rotuloDe="Leads de"
      />

      {!meta.ligada && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          O gasto da Meta ainda não está ligado: falta o token da conta de anúncios <strong>Luzmana - Anuncios</strong> no
          servidor. Leads e vendas já aparecem; gasto, CPL e custos ficam zerados até lá.
        </p>
      )}
      {meta.erro && <p role="alert" className="aviso-erro">{meta.erro} Os números abaixo usam o que já estava gravado.</p>}
      {erro && <p role="alert" className="aviso-erro">{erro}</p>}
      {erroPlanilha && <p role="alert" className="aviso-erro">As vendas não aparecem: {erroPlanilha}</p>}

      <p className="text-xs text-tenue">
        O período vale para os <strong>leads</strong> e para o gasto daqueles dias: as vendas são as daqueles leads, mesmo que
        a venda tenha sido fechada depois.
      </p>

      {/* ─── Indicadores ──────────────────────────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador
          rotulo="Aportes"
          valor={aportes.length ? brl(totalAportes) : "—"}
          nota={aportes.length ? `${aportes.length} no período` : "nenhum no período"}
        />
        <Indicador rotulo="Gasto nas campanhas" valor={brl(totalGasto)} nota={totalCliques ? `${numero(totalCliques)} cliques no link` : undefined} />
        <Indicador rotulo="Leads (nosso banco)" valor={numero(totalLeads)} />
        <Indicador rotulo="CPL" valor={totalLeads && totalGasto ? brl(totalGasto / totalLeads, 2) : "—"} nota="gasto ÷ leads" />
        <Indicador rotulo="Vendas desses leads" valor={numero(totalVendas)} nota={`crédito ${brl(totalCredito)}`} />
        <Indicador rotulo="Assertividade" valor={totalLeads ? pct(totalVendas / totalLeads) : "—"} nota="vendas ÷ leads" />
        <Indicador
          rotulo="Custo por venda"
          valor={totalVendas && totalGasto ? brl(totalGasto / totalVendas) : "—"}
          nota="gasto ÷ vendas"
          destaque
        />
        <Indicador
          rotulo="Custo por cota vendida"
          valor={cotasVendidas && totalGasto ? brl(totalGasto / cotasVendidas) : "—"}
          nota={cotasVendidas ? `${numero(cotasVendidas, 2)} cotas de R$ 60 mil` : "cota = R$ 60 mil de crédito"}
          destaque
        />
      </div>

      {/* ─── Tabela por campanha ──────────────────────────────────── */}
      <section className="painel overflow-x-auto">
        <h2 className="sobrancelha px-5 pt-4">Por campanha</h2>
        <table className="mt-3 w-full min-w-[960px] text-sm">
          <thead>
            <tr className="cabecalho-tabela border-b border-linha">
              <th className="px-5 py-2 text-left">Campanha</th>
              <th className="px-3 py-2 text-right">Gasto</th>
              <th className="px-3 py-2 text-right">Cliques</th>
              <th className="px-3 py-2 text-right">Leads</th>
              <th className="px-3 py-2 text-right">CPL</th>
              <th className="px-3 py-2 text-right">Vendas</th>
              <th className="px-3 py-2 text-right">Assertividade</th>
              <th className="px-3 py-2 text-right">Ticket médio</th>
              <th className="px-5 py-2 text-right">Custo por venda</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linha/70">
            {cs.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-2 font-medium">{c.nome}</td>
                <td className="px-3 py-2 text-right tabular-nums">{brl(c.gasto)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{numero(c.cliques)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{numero(c.leads)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{c.leads && c.gasto ? brl(c.gasto / c.leads, 2) : "—"}</td>
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{numero(c.vendas)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{c.leads ? pct(c.vendas / c.leads) : "—"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{c.vendas ? brl(c.credito / c.vendas) : "—"}</td>
                <td className="px-5 py-2 text-right font-semibold tabular-nums">{c.vendas && c.gasto ? brl(c.gasto / c.vendas) : "—"}</td>
              </tr>
            ))}
            {cs.length === 0 && (
              <tr>
                <td colSpan={9} className="px-5 py-6 text-center text-cinza">Sem leads nem gasto no período.</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-tinta/15 bg-papel font-semibold">
              <td className="px-5 py-2">Total</td>
              <td className="px-3 py-2 text-right tabular-nums">{brl(totalGasto)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{numero(totalCliques)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{numero(totalLeads)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{totalLeads && totalGasto ? brl(totalGasto / totalLeads, 2) : "—"}</td>
              <td className="px-3 py-2 text-right tabular-nums">{numero(totalVendas)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{totalLeads ? pct(totalVendas / totalLeads) : "—"}</td>
              <td className="px-3 py-2 text-right tabular-nums">{totalVendas ? brl(totalCredito / totalVendas) : "—"}</td>
              <td className="px-5 py-2 text-right tabular-nums">{totalVendas && totalGasto ? brl(totalGasto / totalVendas) : "—"}</td>
            </tr>
          </tfoot>
        </table>
        <p className="px-5 py-3 text-xs text-tenue">
          {foraDaConta > 0
            ? `Fora da conta: ${brl(foraDaConta, 2)} em campanhas que nunca trouxeram lead (posts impulsionados, por exemplo).`
            : "Ticket médio = crédito vendido ÷ número de vendas."}
        </p>
      </section>

      {/* ─── Gasto por dia ────────────────────────────────────────── */}
      {comGasto.length > 0 && (
        <section className="painel p-5">
          <h2 className="sobrancelha">Gasto por dia, por campanha</h2>
          <GraficoLinhas
            rotulo="Gasto por dia, por campanha"
            dias={dias}
            formatar={(v) => brl(v)}
            series={comGasto.slice(0, 4).map((c, i) => ({
              nome: c.nome,
              cor: corDaSerie(i),
              valores: dias.map((d) => gasto.porDia.get(d)?.get(c.id) ?? 0),
            }))}
          />
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {/* ─── Ranking de assertividade ───────────────────────────── */}
        <section className="painel p-5">
          <h2 className="sobrancelha">Ranking de assertividade</h2>
          <p className="mt-1 text-xs text-tenue">Vendas ÷ leads · só campanhas com 100 leads ou mais no período.</p>
          <ol className="mt-4 flex flex-col gap-2.5">
            {ranking.map((c, i) => (
              <li key={c.id} className="grid grid-cols-[1.5rem_minmax(0,9rem)_1fr_4.5rem] items-center gap-2 text-sm">
                <span className="font-semibold text-tenue">{i + 1}º</span>
                <span className="truncate" title={c.nome}>{c.nome}</span>
                <div className="h-3 rounded-full bg-tinta/[0.05]">
                  <div
                    className="h-3 rounded-full bg-azul"
                    style={{ width: `${ranking[0]?.taxa ? (c.taxa / ranking[0].taxa) * 100 : 0}%` }}
                  />
                </div>
                <span className="text-right font-semibold tabular-nums">{pct(c.taxa)}</span>
              </li>
            ))}
            {ranking.length === 0 && <li className="text-sm text-cinza">Nenhuma campanha com 100 leads no período.</li>}
          </ol>
        </section>

        {/* ─── Gasto e CPL ────────────────────────────────────────── */}
        <section className="painel p-5">
          <h2 className="sobrancelha">Gasto e CPL por campanha</h2>
          <Legenda itens={[{ cor: corDaSerie(1), rotulo: "Gasto" }]} />
          <div className="mt-3 flex flex-col gap-3">
            {comGasto.map((c) => (
              <div key={c.id} className="text-sm">
                <div className="flex justify-between gap-2">
                  <span className="truncate" title={c.nome}>{c.nome}</span>
                  <span className="font-semibold tabular-nums">
                    {c.leads ? `CPL ${brl(c.gasto / c.leads, 2)}` : "sem lead"}
                  </span>
                </div>
                <Barra valor={c.gasto} maior={maiorGasto} cor={corDaSerie(1)} texto={brl(c.gasto)} />
              </div>
            ))}
            {comGasto.length === 0 && <p className="text-sm text-cinza">Sem gasto da Meta no período.</p>}
          </div>
        </section>

        {/* ─── Leads por campanha ─────────────────────────────────── */}
        <section className="painel p-5">
          <h2 className="sobrancelha">Qual campanha gera mais leads</h2>
          <div className="mt-4 flex flex-col gap-2.5">
            {[...cs]
              .filter((c) => c.leads > 0)
              .sort((a, b) => b.leads - a.leads)
              .map((c) => (
                <div key={c.id} className="grid grid-cols-[minmax(0,9rem)_1fr_7rem] items-center gap-2 text-sm">
                  <span className="truncate" title={c.nome}>{c.nome}</span>
                  <div className="h-3 rounded-full bg-tinta/[0.05]">
                    <div className="h-3 rounded-full bg-azul" style={{ width: `${(c.leads / maiorLeads) * 100}%` }} />
                  </div>
                  <span className="text-right tabular-nums">
                    {numero(c.leads)} <span className="text-tenue">· {totalLeads ? pct(c.leads / totalLeads) : "—"}</span>
                  </span>
                </div>
              ))}
            {totalLeads === 0 && <p className="text-sm text-cinza">Sem leads no período.</p>}
          </div>
        </section>

        {/* ─── Vendas e ticket médio ──────────────────────────────── */}
        <section className="painel p-5">
          <h2 className="sobrancelha">Vendas e ticket médio</h2>
          <div className="mt-4 flex flex-col gap-2.5">
            {comVenda.map((c) => (
              <div key={c.id} className="grid grid-cols-[minmax(0,9rem)_1fr_9rem] items-center gap-2 text-sm">
                <span className="truncate" title={c.nome}>{c.nome}</span>
                <div className="h-3 rounded-full bg-tinta/[0.05]">
                  <div className="h-3 rounded-full bg-tinta" style={{ width: `${(c.vendas / maiorVendas) * 100}%` }} />
                </div>
                <span className="text-right tabular-nums">
                  {c.vendas} {c.vendas === 1 ? "venda" : "vendas"}{" "}
                  <span className="text-tenue">· {brl(c.credito / c.vendas)}</span>
                </span>
              </div>
            ))}
            {comVenda.length === 0 && <p className="text-sm text-cinza">Nenhuma venda desses leads ainda.</p>}
          </div>
          <p className="mt-3 text-xs text-tenue">Ticket médio = crédito vendido ÷ número de vendas.</p>
        </section>
      </div>

      <Aportes aportes={aportes} podeLancar={s.tipo === "master"} gasto={totalGasto} />
    </div>
  );
}
