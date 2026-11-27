import { exigirGestor } from "@/lib/sessao";
import { dataBr, numero } from "@/lib/formato";
import { diasEntre, leadsPorCampanhaDia, validarPeriodo, vendasDosLeads, type VendaDeLead } from "@/lib/leads";
import BotaoAtualizar from "@/components/botao-atualizar";
import FiltroDatas from "./filtro-datas";
import { atalhos, lerPeriodo } from "./periodo";
import { brl, corDaSerie, diaCurto, GraficoLinhas, Indicador, nomeCurto, pct, Pizza } from "./pecas";

export const metadata = { title: "Leads — Dashboard" };

/**
 * Leads › Dashboard (igual ao do Polaris, só com a captação própria da Luzmana):
 * leads por dia e por campanha e as vendas que esses leads trouxeram.
 */
export default async function DashboardLeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirGestor();
  const { inicio, fim, hoje } = lerPeriodo(await searchParams, 7);

  let erro = validarPeriodo(inicio, fim);
  let linhas: Awaited<ReturnType<typeof leadsPorCampanhaDia>> = [];
  let vendas: VendaDeLead[] = [];
  let lidaEm: number | undefined;
  let erroPlanilha: string | null = null;
  if (!erro) {
    try {
      linhas = await leadsPorCampanhaDia(inicio, fim);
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

  const dias = diasEntre(inicio, fim);

  // Campanhas, da que mais trouxe leads para a que menos.
  const porCampanha = new Map<string, { nome: string; total: number; dia: Map<string, number> }>();
  for (const l of linhas) {
    const c = porCampanha.get(l.campanhaId) ?? { nome: nomeCurto(l.campanha), total: 0, dia: new Map() };
    c.total += l.leads;
    c.dia.set(l.dia, (c.dia.get(l.dia) ?? 0) + l.leads);
    porCampanha.set(l.campanhaId, c);
  }
  // Vendas de campanhas sem lead no período não existem (o período é dos leads).
  const campanhas = [...porCampanha.entries()].sort((a, b) => b[1].total - a[1].total);
  const total = campanhas.reduce((s, [, c]) => s + c.total, 0);
  const media = dias.length ? total / dias.length : 0;
  const totalVendas = vendas.length;
  const creditoTotal = vendas.reduce((s, v) => s + v.credito, 0);
  const vendasDa = (id: string) => vendas.filter((v) => v.campanhaId === id);
  const nomeDa = (id: string) => porCampanha.get(id)?.nome ?? "—";
  const porDia = (d: string) => campanhas.reduce((s, [, c]) => s + (c.dia.get(d) ?? 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-cinza">
          Leads de <strong className="text-tinta">{dataBr(inicio)}</strong> a{" "}
          <strong className="text-tinta">{dataBr(fim)}</strong>
        </p>
        {lidaEm !== undefined && <BotaoAtualizar lidaEm={lidaEm} />}
      </div>

      <FiltroDatas caminho="/leads" inicio={inicio} fim={fim} hoje={hoje} atalhos={atalhos(hoje)} />

      {erro && <p role="alert" className="aviso-erro">{erro}</p>}
      {erroPlanilha && (
        <p role="alert" className="aviso-erro">
          Os leads aparecem, mas as vendas não: {erroPlanilha}
        </p>
      )}

      {/* ─── Indicadores ──────────────────────────────────────────── */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Leads no período" valor={numero(total)} destaque />
        <Indicador rotulo="Média por dia" valor={numero(media, 1)} />
        <Indicador
          rotulo="Vendas desses leads"
          valor={numero(totalVendas)}
          nota={totalVendas ? `crédito ${brl(creditoTotal)}` : undefined}
        />
        <Indicador rotulo="Conversão" valor={total ? pct(totalVendas / total) : "—"} nota="vendas ÷ leads" />
      </div>

      {/* ─── Por dia: tabela e gráfico ────────────────────────────── */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className="painel overflow-x-auto">
          <h2 className="sobrancelha px-5 pt-4">Leads por dia</h2>
          <table className="mt-3 w-full min-w-[420px] text-sm">
            <thead>
              <tr className="cabecalho-tabela border-b border-linha">
                <th className="px-5 py-2 text-left">Dia</th>
                {campanhas.map(([id, c]) => (
                  <th key={id} className="px-3 py-2 text-right">{c.nome}</th>
                ))}
                <th className="px-5 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linha/70">
              {dias.map((d) => (
                <tr key={d}>
                  <td className="px-5 py-1.5">{dataBr(d)}</td>
                  {campanhas.map(([id, c]) => (
                    <td key={id} className="px-3 py-1.5 text-right tabular-nums">
                      {c.dia.get(d) ? numero(c.dia.get(d)!) : <span className="text-tenue/60">–</span>}
                    </td>
                  ))}
                  <td className="px-5 py-1.5 text-right font-semibold tabular-nums">{numero(porDia(d))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-tinta/15 bg-papel font-semibold">
                <td className="px-5 py-2">Total</td>
                {campanhas.map(([id, c]) => (
                  <td key={id} className="px-3 py-2 text-right tabular-nums">{numero(c.total)}</td>
                ))}
                <td className="px-5 py-2 text-right tabular-nums">{numero(total)}</td>
              </tr>
              <tr className="bg-papel/60">
                <td className="px-5 py-2 text-cinza">Vendas</td>
                {campanhas.map(([id]) => (
                  <td key={id} className="px-3 py-2 text-right tabular-nums">{numero(vendasDa(id).length)}</td>
                ))}
                <td className="px-5 py-2 text-right font-semibold tabular-nums">{numero(totalVendas)}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <section className="painel p-5">
          <h2 className="sobrancelha">Leads por dia, por campanha</h2>
          {total === 0 ? (
            <p className="py-10 text-center text-sm text-cinza">Sem leads no período.</p>
          ) : (
            <GraficoLinhas
              rotulo="Leads por dia, por campanha"
              dias={dias}
              series={[
                ...campanhas.slice(0, 3).map(([, c], i) => ({
                  nome: c.nome,
                  cor: corDaSerie(i),
                  valores: dias.map((d) => c.dia.get(d) ?? 0),
                })),
                ...(campanhas.length > 1
                  ? [{ nome: "Total", cor: corDaSerie(3), valores: dias.map(porDia) }]
                  : []),
              ]}
            />
          )}
        </section>
      </div>

      {/* ─── Vendas desses leads ─────────────────────────────────── */}
      <section className="painel overflow-x-auto">
        <h2 className="sobrancelha px-5 pt-4">Vendas trazidas por esses leads</h2>
        <p className="px-5 pt-1 text-xs text-tenue">
          Vendas da planilha cujo ID (ou, sem ID, o telefone) é de um lead que chegou no período — mesmo que a venda tenha
          sido fechada depois.
        </p>
        <table className="mt-3 w-full min-w-[560px] text-sm">
          <thead>
            <tr className="cabecalho-tabela border-b border-linha">
              <th className="px-5 py-2 text-left">Campanha</th>
              <th className="px-3 py-2 text-right">Leads</th>
              <th className="px-3 py-2 text-right">Vendas</th>
              <th className="px-3 py-2 text-right">Conversão</th>
              <th className="px-3 py-2 text-right">Crédito vendido</th>
              <th className="px-5 py-2 text-right">Ticket médio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linha/70">
            {campanhas.map(([id, c]) => {
              const vs = vendasDa(id);
              const cred = vs.reduce((s, v) => s + v.credito, 0);
              return (
                <tr key={id}>
                  <td className="px-5 py-2 font-medium">{c.nome}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{numero(c.total)}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{numero(vs.length)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.total ? pct(vs.length / c.total) : "—"}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{brl(cred)}</td>
                  <td className="px-5 py-2 text-right tabular-nums">{vs.length ? brl(cred / vs.length) : "—"}</td>
                </tr>
              );
            })}
            {campanhas.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-6 text-center text-cinza">Sem leads no período.</td>
              </tr>
            )}
          </tbody>
        </table>

        {vendas.length > 0 && (
          <>
            <h3 className="sobrancelha mt-4 border-t border-linha px-5 pt-4">Quais vendas</h3>
            <table className="mt-2 w-full min-w-[720px] text-sm">
              <thead>
                <tr className="cabecalho-tabela border-b border-linha">
                  <th className="px-5 py-2 text-left">Venda</th>
                  <th className="px-3 py-2 text-left">Cliente</th>
                  <th className="px-3 py-2 text-left">Operador(a)</th>
                  <th className="px-3 py-2 text-left">Campanha</th>
                  <th className="px-3 py-2 text-left">Lead chegou</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-5 py-2 text-right">Crédito</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linha/70">
                {vendas.map((v, i) => (
                  <tr key={`${v.data}-${i}`}>
                    <td className="px-5 py-2 tabular-nums">{dataBr(v.data)}</td>
                    <td className="px-3 py-2">{v.cliente}</td>
                    <td className="px-3 py-2">{v.operador}</td>
                    <td className="px-3 py-2">{nomeDa(v.campanhaId)}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {diaCurto(v.diaDoLead)}
                      {v.porTelefone && (
                        <span className="ml-1.5 text-xs text-tenue" title="Ligado ao lead pelo telefone (a venda não tem o ID do lead)">
                          pelo telefone
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{v.status}</td>
                    <td className="px-5 py-2 text-right font-semibold tabular-nums">{brl(v.credito)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <div className="h-3" />
      </section>

      {/* ─── Participação ─────────────────────────────────────────── */}
      <section className="painel p-5">
        <h2 className="sobrancelha">Participação de cada campanha nos leads</h2>
        <Pizza rotulo="Participação de cada campanha nos leads" fatias={campanhas.map(([, c]) => ({ nome: c.nome, valor: c.total }))} />
      </section>
    </div>
  );
}
