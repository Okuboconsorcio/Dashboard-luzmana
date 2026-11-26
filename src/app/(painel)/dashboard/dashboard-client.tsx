"use client";

import { useMemo } from "react";
import type { Ciclo } from "@/lib/ciclos";
import { cicloDaData, diasUteisEntre, ehDiaUtil } from "@/lib/ciclos";
import { useFiltroLembrado } from "@/lib/filtros-lembrados";
import { VALOR_DA_COTA, cotasDe, dataBr, moeda, numero, percentual } from "@/lib/formato";
import { chaveNome } from "@/lib/texto";
import Cabecalho from "@/components/cabecalho";
import FiltroPeriodo, { Indicador, Seletor, type ModoPeriodo } from "@/components/filtro-periodo";
import { GraficoBarrasEquipes, GraficoPizza, GraficoDiario, type Fatia, type Dia } from "./graficos";

export type VendaResumo = {
  data: string;
  credito: number;
  supervisao: string;
  operador: string;
  auditoria: string;
  status: string;
};

const unicos = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b, "pt-BR"));

export default function DashboardClient({
  vendas,
  equipes,
  ciclos,
  cicloPadrao,
  hoje,
  lidaEm,
  semData = [],
}: {
  vendas: VendaResumo[];
  equipes: { equipe: string; alocacoes: { vendedorId: string; inicio: string; fim: string | null }[] }[];
  ciclos: Ciclo[];
  cicloPadrao: string;
  hoje: string;
  lidaEm: number;
  semData?: number[];
}) {
  const inicial = ciclos.find((c) => c.chave === cicloPadrao);
  const [modo, setModo] = useFiltroLembrado<ModoPeriodo>("dash.modo", "ciclo");
  const [ciclo, setCiclo] = useFiltroLembrado("dash.ciclo", cicloPadrao);
  const [de, setDe] = useFiltroLembrado("dash.de", inicial?.inicio ?? "");
  const [ate, setAte] = useFiltroLembrado("dash.ate", inicial?.fim ?? "");
  const [fSup, setFSup] = useFiltroLembrado("dash.sup", "");
  const [fOp, setFOp] = useFiltroLembrado("dash.op", "");
  const [fAud, setFAud] = useFiltroLembrado("dash.aud", "");
  const [fStatus, setFStatus] = useFiltroLembrado("dash.status", "");

  const cicloSel = ciclos.find((c) => c.chave === ciclo);
  const inicio = modo === "ciclo" ? (cicloSel?.inicio ?? "") : de;
  const fim = modo === "ciclo" ? (cicloSel?.fim ?? "") : ate;

  // Opções dos filtros: só o que existe no período (a planilha tem anos de história).
  const doPeriodo = useMemo(
    () => vendas.filter((v) => (!inicio || v.data >= inicio) && (!fim || v.data <= fim)),
    [vendas, inicio, fim]
  );
  const opSup = useMemo(() => unicos(doPeriodo.map((v) => v.supervisao)), [doPeriodo]);
  const opOp = useMemo(
    () => unicos(doPeriodo.filter((v) => !fSup || v.supervisao === fSup).map((v) => v.operador)),
    [doPeriodo, fSup]
  );
  const opAud = useMemo(() => unicos(doPeriodo.map((v) => v.auditoria)), [doPeriodo]);
  const opStatus = useMemo(() => unicos(doPeriodo.map((v) => v.status)), [doPeriodo]);

  const filtradas = useMemo(
    () =>
      doPeriodo.filter(
        (v) =>
          (!fSup || v.supervisao === fSup) &&
          (!fOp || v.operador === fOp) &&
          (!fAud || v.auditoria === fAud) &&
          (!fStatus || v.status === fStatus)
      ),
    [doPeriodo, fSup, fOp, fAud, fStatus]
  );

  /* ─── Indicadores ─────────────────────────────────────────────── */
  const credito = filtradas.reduce((s, v) => s + v.credito, 0);
  const contratos = filtradas.length;
  const cotasVendidas = credito / VALOR_DA_COTA;
  const ticket = contratos ? credito / contratos : 0;

  // Operadores ativos = quem estava nas equipes no ciclo (o escolhido, ou o da
  // data final quando o filtro é por período), respeitando a supervisão filtrada.
  // Sem ninguém nas equipes naquele ciclo, conta quem vendeu no período.
  const cicloBase = modo === "ciclo" && cicloSel ? cicloSel.chave : cicloDaData(fim || hoje).chave;
  const operadoresAtivos = useMemo(() => {
    if (fOp) return 1;
    const ids = new Set(
      equipes
        .filter((e) => !fSup || chaveNome(e.equipe) === chaveNome(fSup))
        .flatMap((e) => e.alocacoes)
        .filter((a) => a.inicio <= cicloBase && (a.fim === null || a.fim >= cicloBase))
        .map((a) => a.vendedorId)
    );
    if (ids.size > 0) return ids.size;
    return new Set(filtradas.map((v) => v.operador)).size;
  }, [equipes, fSup, fOp, filtradas, cicloBase]);
  const usaCadastro =
    !fOp &&
    equipes.some((e) => e.alocacoes.some((a) => a.inicio <= cicloBase && (a.fim === null || a.fim >= cicloBase)));
  const mediaCotas = operadoresAtivos ? cotasVendidas / operadoresAtivos : 0;

  /* ─── Por equipe ──────────────────────────────────────────────── */
  const porEquipe = useMemo(() => {
    const m = new Map<string, { credito: number; contratos: number }>();
    for (const v of filtradas) {
      const a = m.get(v.supervisao) ?? { credito: 0, contratos: 0 };
      a.credito += v.credito;
      a.contratos += 1;
      m.set(v.supervisao, a);
    }
    return [...m.entries()]
      .map(([equipe, d]) => ({ equipe, ...d }))
      .sort((a, b) => b.credito - a.credito);
  }, [filtradas]);

  const fatias: Fatia[] = useMemo(() => {
    const principais = porEquipe.slice(0, 4).map((e) => ({ nome: e.equipe, valor: e.credito }));
    const resto = porEquipe.slice(4).reduce((s, e) => s + e.credito, 0);
    return resto > 0 ? [...principais, { nome: "Outras", valor: resto }] : principais;
  }, [porEquipe]);

  /* ─── Top 10 vendedores ───────────────────────────────────────── */
  const top10 = useMemo(() => {
    const m = new Map<string, { credito: number; contratos: number; equipes: Map<string, number> }>();
    for (const v of filtradas) {
      const a = m.get(v.operador) ?? { credito: 0, contratos: 0, equipes: new Map() };
      a.credito += v.credito;
      a.contratos += 1;
      a.equipes.set(v.supervisao, (a.equipes.get(v.supervisao) ?? 0) + v.credito);
      m.set(v.operador, a);
    }
    return [...m.entries()]
      .map(([operador, d]) => ({
        operador,
        equipe: [...d.equipes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—",
        credito: d.credito,
        contratos: d.contratos,
      }))
      .sort((a, b) => b.credito - a.credito)
      .slice(0, 10);
  }, [filtradas]);

  /* ─── Dia a dia (dias úteis do período, até hoje) ─────────────── */
  const dias: Dia[] = useMemo(() => {
    const soma = new Map<string, { valor: number; contratos: number }>();
    for (const v of filtradas) {
      const a = soma.get(v.data) ?? { valor: 0, contratos: 0 };
      a.valor += v.credito;
      a.contratos += 1;
      soma.set(v.data, a);
    }
    const ini = inicio || [...soma.keys()].sort()[0] || hoje;
    const limite = fim && fim < hoje ? fim : hoje;
    const datas = new Set(ini <= limite ? diasUteisEntre(ini, limite) : []);
    for (const d of soma.keys()) if (d >= ini && d <= limite) datas.add(d);
    return [...datas].sort().map((data) => ({
      data,
      valor: soma.get(data)?.valor ?? 0,
      contratos: soma.get(data)?.contratos ?? 0,
      util: ehDiaUtil(data),
    }));
  }, [filtradas, inicio, fim, hoje]);

  function limpar() {
    setModo("ciclo");
    setCiclo(cicloPadrao);
    setDe(inicial?.inicio ?? "");
    setAte(inicial?.fim ?? "");
    setFSup("");
    setFOp("");
    setFAud("");
    setFStatus("");
  }
  const temFiltro = modo !== "ciclo" || ciclo !== cicloPadrao || fSup || fOp || fAud || fStatus;

  return (
    <div className="flex flex-col gap-5">
      <Cabecalho
        bloco="Vendas"
        titulo="Dashboard de vendas"
        lidaEm={lidaEm}
        resumo={
          <>
            {contratos} venda{contratos === 1 ? "" : "s"}
            {inicio && fim && (
              <>
                {" "}
                entre {dataBr(inicio)} e {dataBr(fim)}
              </>
            )}
            {modo === "ciclo" && cicloSel && <> · ciclo {cicloSel.nome}</>}
          </>
        }
      />

      {semData.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          {semData.length === 1 ? "A linha" : "As linhas"} {semData.slice(0, 8).join(", ")}
          {semData.length > 8 && ` e mais ${semData.length - 8}`} da planilha{" "}
          {semData.length === 1 ? "ficou" : "ficaram"} de fora por não ter DATA VENDA válida (dd/mm/aaaa).
        </p>
      )}

      {/* Filtros */}
      <div className="painel p-4">
        <FiltroPeriodo
          modo={modo}
          setModo={setModo}
          ciclos={ciclos}
          ciclo={ciclo}
          setCiclo={setCiclo}
          de={de}
          setDe={setDe}
          ate={ate}
          setAte={setAte}
        />
        <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Seletor
            rotulo="Supervisão"
            valor={fSup}
            aoMudar={(v) => {
              setFSup(v);
              setFOp("");
            }}
            opcoes={opSup}
          />
          <Seletor rotulo="Operador(a)" valor={fOp} aoMudar={setFOp} opcoes={opOp} />
          <Seletor rotulo="Auditoria" valor={fAud} aoMudar={setFAud} opcoes={opAud} />
          <Seletor rotulo="Status da venda" valor={fStatus} aoMudar={setFStatus} opcoes={opStatus} />
        </div>
        {temFiltro && (
          <button onClick={limpar} className="link mt-3 text-xs">
            Limpar filtros (voltar ao ciclo atual)
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Indicador rotulo="Crédito total vendido" valor={moeda(credito)} destaque />
        <Indicador rotulo="Nº de contratos vendidos" valor={numero(contratos)} />
        <Indicador rotulo="Cotas vendidas" valor={cotasDe(credito)} nota="crédito ÷ R$ 60.000" />
        <Indicador rotulo="Ticket médio" valor={moeda(ticket)} nota="crédito ÷ contratos" />
        <Indicador
          rotulo="Média de cotas por operador"
          valor={numero(mediaCotas, 2)}
          nota={`${numero(cotasVendidas, 2)} cotas ÷ ${operadoresAtivos} ${
            usaCadastro ? "operadores ativos" : "operadores que venderam"
          }`}
        />
      </div>

      {/* Gráficos por equipe */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GraficoBarrasEquipes
          barras={porEquipe.map((e) => ({ nome: e.equipe, valor: e.credito, contratos: e.contratos }))}
        />
        <GraficoPizza fatias={fatias} total={credito} />
      </div>

      {/* Tabela de supervisão */}
      <section className="painel">
        <div className="px-5 pt-5">
          <h2 className="sobrancelha">Supervisão</h2>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="cabecalho-tabela border-y border-linha text-left">
                <th className="px-5 py-2.5">Equipe</th>
                <th className="px-4 py-2.5 text-right">Crédito vendido</th>
                <th className="px-4 py-2.5 text-right">Contratos</th>
                <th className="px-4 py-2.5 text-right">Ticket médio</th>
                <th className="px-5 py-2.5 text-right">Participação</th>
              </tr>
            </thead>
            <tbody>
              {porEquipe.length === 0 && <LinhaVazia colunas={5} />}
              {porEquipe.map((e) => (
                <tr key={e.equipe} className="border-b border-linha/70 last:border-0">
                  <td className="whitespace-nowrap px-5 py-3 font-medium">{e.equipe}</td>
                  <td className="numero px-4 py-3 text-right">{moeda(e.credito)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{e.contratos}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{moeda(e.credito / e.contratos)}</td>
                  <td className="px-5 py-3 text-right">
                    <Participacao valor={credito ? (e.credito / credito) * 100 : 0} />
                  </td>
                </tr>
              ))}
            </tbody>
            {porEquipe.length > 1 && (
              <tfoot>
                <tr className="border-t-2 border-tinta/15 font-semibold">
                  <td className="px-5 py-3">Total</td>
                  <td className="numero px-4 py-3 text-right">{moeda(credito)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{contratos}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{moeda(ticket)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">100,0%</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Top 10 vendedores */}
      <section className="painel">
        <div className="px-5 pt-5">
          <h2 className="sobrancelha">Equipe de vendas — 10 maiores em crédito</h2>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="cabecalho-tabela border-y border-linha text-left">
                <th className="w-10 px-5 py-2.5">#</th>
                <th className="px-4 py-2.5">Equipe</th>
                <th className="px-4 py-2.5">Operador(a)</th>
                <th className="px-4 py-2.5 text-right">Crédito vendido</th>
                <th className="px-4 py-2.5 text-right">Cotas vendidas</th>
                <th className="px-5 py-2.5 text-right">Ticket médio</th>
              </tr>
            </thead>
            <tbody>
              {top10.length === 0 && <LinhaVazia colunas={6} />}
              {top10.map((l, i) => (
                <tr key={l.operador} className="border-b border-linha/70 last:border-0">
                  <td className="px-5 py-3">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[0.7rem] font-bold ${
                        i === 0 ? "bg-azul text-white" : i < 3 ? "bg-tinta text-white" : "bg-papel text-cinza"
                      }`}
                    >
                      {i + 1}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-cinza">{l.equipe}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium">{l.operador}</td>
                  <td className="numero px-4 py-3 text-right">{moeda(l.credito)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{cotasDe(l.credito)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{moeda(l.credito / l.contratos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <GraficoDiario dias={dias} />
    </div>
  );
}

function LinhaVazia({ colunas }: { colunas: number }) {
  return (
    <tr>
      <td colSpan={colunas} className="px-5 py-10 text-center text-cinza">
        Nenhuma venda com esses filtros.
      </td>
    </tr>
  );
}

function Participacao({ valor }: { valor: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-linha sm:block">
        <span className="block h-full rounded-full bg-azul" style={{ width: `${Math.min(100, valor)}%` }} />
      </span>
      <span className="w-14 text-right tabular-nums">{percentual(valor)}</span>
    </span>
  );
}
