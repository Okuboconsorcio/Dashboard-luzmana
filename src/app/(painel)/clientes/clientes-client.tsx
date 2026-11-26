"use client";

import { useMemo, useState, useTransition } from "react";
import type { Ciclo } from "@/lib/ciclos";
import { useFiltroLembrado } from "@/lib/filtros-lembrados";
import { META_PADRAO, VALOR_DA_COTA, cotasDe, dataBr, moeda } from "@/lib/formato";
import { chaveNome } from "@/lib/texto";
import Cabecalho from "@/components/cabecalho";
import FiltroPeriodo, { Indicador, Seletor, type ModoPeriodo } from "@/components/filtro-periodo";
import { abrirFicha, type Ficha } from "./actions";

export type Cliente = {
  linha: number;
  data: string;
  cliente: string;
  contrato: string;
  credito: number;
  supervisao: string;
  operador: string;
  status: string;
  comissao: string;
  fase: string;
  documento: string;
  assinatura: string;
  auditoria: string;
};

const POR_PAGINA = 100;
const unicos = (l: string[]) =>
  [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));

export default function ClientesClient({
  clientes,
  metas,
  ciclos,
  cicloPadrao,
  lidaEm,
  titulo,
}: {
  clientes: Cliente[];
  metas: Record<string, number>;
  ciclos: Ciclo[];
  cicloPadrao: string;
  lidaEm: number;
  titulo: string;
}) {
  const inicial = ciclos.find((c) => c.chave === cicloPadrao);
  const [modo, setModo] = useFiltroLembrado<ModoPeriodo>("cli.modo", "ciclo");
  const [ciclo, setCiclo] = useFiltroLembrado("cli.ciclo", cicloPadrao);
  const [de, setDe] = useFiltroLembrado("cli.de", inicial?.inicio ?? "");
  const [ate, setAte] = useFiltroLembrado("cli.ate", inicial?.fim ?? "");
  const [fComissao, setFComissao] = useFiltroLembrado("cli.comissao", "");
  const [fFase, setFFase] = useFiltroLembrado("cli.fase", "");
  const [fStatus, setFStatus] = useFiltroLembrado("cli.status", "");
  const [fDocumento, setFDocumento] = useFiltroLembrado("cli.documento", "");
  const [fAssinatura, setFAssinatura] = useFiltroLembrado("cli.assinatura", "");
  const [fAuditoria, setFAuditoria] = useFiltroLembrado("cli.auditoria", "");
  const [busca, setBusca] = useState("");
  const [limite, setLimite] = useState(POR_PAGINA);
  const [ficha, setFicha] = useState<{ cliente: Cliente; dados: Ficha | null } | null>(null);
  const [, iniciar] = useTransition();

  const cicloSel = ciclos.find((c) => c.chave === ciclo);
  const inicio = modo === "ciclo" ? (cicloSel?.inicio ?? "") : de;
  const fim = modo === "ciclo" ? (cicloSel?.fim ?? "") : ate;

  const doPeriodo = useMemo(
    () => clientes.filter((v) => (!inicio || v.data >= inicio) && (!fim || v.data <= fim)),
    [clientes, inicio, fim]
  );

  const filtradas = useMemo(() => {
    const termo = chaveNome(busca);
    return doPeriodo.filter(
      (v) =>
        (!fComissao || v.comissao === fComissao) &&
        (!fFase || v.fase === fFase) &&
        (!fStatus || v.status === fStatus) &&
        (!fDocumento || v.documento === fDocumento) &&
        (!fAssinatura || v.assinatura === fAssinatura) &&
        (!fAuditoria || v.auditoria === fAuditoria) &&
        (!termo ||
          chaveNome(v.cliente).includes(termo) ||
          v.contrato.includes(termo) ||
          chaveNome(v.operador).includes(termo))
    );
  }, [doPeriodo, fComissao, fFase, fStatus, fDocumento, fAssinatura, fAuditoria, busca]);

  const credito = filtradas.reduce((s, v) => s + v.credito, 0);
  const contratos = filtradas.length;
  const ticket = contratos ? credito / contratos : 0;

  const equipe = useMemo(() => {
    const m = new Map<string, { credito: number; contratos: number }>();
    for (const v of filtradas) {
      const a = m.get(v.operador) ?? { credito: 0, contratos: 0 };
      a.credito += v.credito;
      a.contratos += 1;
      m.set(v.operador, a);
    }
    return [...m.entries()]
      .map(([operador, d]) => {
        const meta = metas[chaveNome(operador)] ?? META_PADRAO;
        return { operador, ...d, meta, falta: meta - d.credito };
      })
      .sort((a, b) => b.credito - a.credito);
  }, [filtradas, metas]);

  function limpar() {
    setModo("ciclo");
    setCiclo(cicloPadrao);
    setDe(inicial?.inicio ?? "");
    setAte(inicial?.fim ?? "");
    setFComissao("");
    setFFase("");
    setFStatus("");
    setFDocumento("");
    setFAssinatura("");
    setFAuditoria("");
    setBusca("");
  }
  const temFiltro =
    modo !== "ciclo" ||
    ciclo !== cicloPadrao ||
    fComissao ||
    fFase ||
    fStatus ||
    fDocumento ||
    fAssinatura ||
    fAuditoria ||
    busca;

  function abrir(c: Cliente) {
    setFicha({ cliente: c, dados: null });
    iniciar(async () => {
      const dados = await abrirFicha(c.linha, c.contrato);
      setFicha({ cliente: c, dados });
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <Cabecalho
        bloco="Vendas / Meus clientes"
        titulo={titulo}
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
          permitirTodos
        />
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Seletor rotulo="Comissão" valor={fComissao} aoMudar={setFComissao} opcoes={unicos(doPeriodo.map((v) => v.comissao))} />
          <Seletor rotulo="Fase" valor={fFase} aoMudar={setFFase} opcoes={unicos(doPeriodo.map((v) => v.fase))} />
          <Seletor rotulo="Status" valor={fStatus} aoMudar={setFStatus} opcoes={unicos(doPeriodo.map((v) => v.status))} />
          <Seletor rotulo="Documento" valor={fDocumento} aoMudar={setFDocumento} opcoes={unicos(doPeriodo.map((v) => v.documento))} />
          <Seletor rotulo="Assinatura" valor={fAssinatura} aoMudar={setFAssinatura} opcoes={unicos(doPeriodo.map((v) => v.assinatura))} />
          <Seletor rotulo="Auditoria" valor={fAuditoria} aoMudar={setFAuditoria} opcoes={unicos(doPeriodo.map((v) => v.auditoria))} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por cliente, contrato ou operador"
            className="campo max-w-sm"
          />
          {temFiltro && (
            <button onClick={limpar} className="link text-xs">
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Crédito vendido" valor={moeda(credito)} destaque />
        <Indicador rotulo="Nº de contratos" valor={String(contratos)} />
        <Indicador rotulo="Ticket médio" valor={moeda(ticket)} />
      </div>

      {/* Clientes */}
      <section className="painel">
        <div className="px-5 pt-5">
          <h2 className="sobrancelha">Clientes</h2>
          <p className="mt-1 text-xs text-tenue">Clique em uma linha para abrir a ficha completa do cliente.</p>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="cabecalho-tabela border-y border-linha text-left">
                <th className="px-5 py-2.5">Operador(a)</th>
                <th className="px-4 py-2.5">Nome do cliente</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Comissão</th>
                <th className="px-4 py-2.5">Fase</th>
                <th className="px-4 py-2.5">Documento</th>
                <th className="px-4 py-2.5">Assinatura</th>
                <th className="px-5 py-2.5">Auditoria</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.slice(0, limite).map((v) => (
                <tr
                  key={v.linha}
                  onClick={() => abrir(v)}
                  className="cursor-pointer border-b border-linha/70 transition-colors last:border-0 hover:bg-azul/[0.04]"
                >
                  <td className="whitespace-nowrap px-5 py-3 font-medium">{v.operador}</td>
                  <td className="min-w-[240px] px-4 py-3">
                    <span className="font-medium">{v.cliente}</span>
                    <span className="block text-xs text-tenue">
                      {v.contrato || "sem contrato"} · {dataBr(v.data)} · {moeda(v.credito)}
                    </span>
                  </td>
                  <td className="px-4 py-3"><Selo valor={v.status} /></td>
                  <td className="px-4 py-3"><Selo valor={v.comissao} /></td>
                  <td className="px-4 py-3"><Selo valor={v.fase} /></td>
                  <td className="px-4 py-3"><Selo valor={v.documento} /></td>
                  <td className="px-4 py-3"><Selo valor={v.assinatura} /></td>
                  <td className="px-5 py-3"><Selo valor={v.auditoria} /></td>
                </tr>
              ))}
              {filtradas.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-cinza">
                    {clientes.length === 0
                      ? "Nenhum cliente da sua equipe na planilha ainda."
                      : "Nenhum cliente encontrado com esses filtros."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {filtradas.length > limite && (
          <div className="border-t border-linha px-5 py-3 text-center">
            <button onClick={() => setLimite((l) => l + POR_PAGINA)} className="link text-sm">
              Mostrar mais ({filtradas.length - limite} restantes)
            </button>
          </div>
        )}
      </section>

      {/* Resumo por operador */}
      <section className="painel">
        <div className="px-5 pt-5">
          <h2 className="sobrancelha">Minha equipe</h2>
          <p className="mt-1 text-xs text-tenue">
            Resultado de cada operador(a) com os filtros acima. Meta conforme cadastrado em Equipes (padrão 13 cotas).
          </p>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="cabecalho-tabela border-y border-linha text-left">
                <th className="px-5 py-2.5">Operador(a)</th>
                <th className="px-4 py-2.5 text-right">Crédito</th>
                <th className="px-4 py-2.5 text-right">Contratos</th>
                <th className="px-4 py-2.5 text-right">Cotas</th>
                <th className="px-5 py-2.5 text-right">Falta para a meta</th>
              </tr>
            </thead>
            <tbody>
              {equipe.map((l) => (
                <tr key={l.operador} className="border-b border-linha/70 last:border-0">
                  <td className="px-5 py-2.5 font-medium">{l.operador}</td>
                  <td className="numero px-4 py-2.5 text-right">{moeda(l.credito)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{l.contratos}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {cotasDe(l.credito)} / {(l.meta / VALOR_DA_COTA).toLocaleString("pt-BR")}
                  </td>
                  <td className={`px-5 py-2.5 text-right tabular-nums ${l.falta <= 0 ? "font-semibold text-emerald-700" : ""}`}>
                    {l.falta <= 0 ? "Meta batida" : moeda(l.falta)}
                  </td>
                </tr>
              ))}
              {equipe.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-cinza">
                    Sem vendas com esses filtros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {ficha && <PainelFicha cliente={ficha.cliente} dados={ficha.dados} aoFechar={() => setFicha(null)} />}
    </div>
  );
}

/* ─── Peças ─────────────────────────────────────────────────────────── */

const VERDES = ["OK", "ATIVO", "COMISSIONADO", "ASSINADO", "CONTRATO DIGITAL", "PAGO", "ALOCADO"];
const VERMELHOS = ["CANCEL", "NC", "RECUSA", "PENDENTE", "NEGAD", "INADIMPL"];

function corDoSelo(valor: string) {
  if (VERDES.some((v) => valor === v || valor.startsWith(`${v} `))) return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  if (VERMELHOS.some((v) => valor.includes(v))) return "bg-red-50 text-red-800 ring-red-200";
  if (valor.startsWith("FASE")) return "bg-azul/[0.07] text-azul-escuro ring-azul/20";
  return "bg-amber-50 text-amber-900 ring-amber-200";
}

function Selo({ valor }: { valor: string }) {
  if (!valor || valor === "-" || valor.startsWith("SEM ")) return <span className="text-tenue">—</span>;
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${corDoSelo(valor)}`}>
      {valor}
    </span>
  );
}

function PainelFicha({
  cliente,
  dados,
  aoFechar,
}: {
  cliente: Cliente;
  dados: Ficha | null;
  aoFechar: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Ficha do cliente">
      <button className="absolute inset-0 bg-tinta/40" onClick={aoFechar} aria-label="Fechar ficha" />
      <aside className="relative flex h-full w-full max-w-lg flex-col overflow-hidden bg-white shadow-2xl">
        <div className="bg-tinta px-6 py-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-azul-claro">Ficha do cliente</p>
              <h2 className="mt-1 text-lg font-semibold leading-tight">{cliente.cliente}</h2>
              <p className="mt-1 text-sm text-white/60">
                Contrato {cliente.contrato || "—"} · {moeda(cliente.credito)}
              </p>
            </div>
            <button onClick={aoFechar} className="rounded-lg border border-white/20 px-2.5 py-1 text-sm text-white/80 hover:text-white">
              Fechar
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {!dados && <p className="py-8 text-center text-sm text-cinza">Carregando…</p>}
          {dados && "erro" in dados && <p className="aviso-erro">{dados.erro}</p>}
          {dados && "campos" in dados && (
            <dl className="divide-y divide-linha">
              {dados.campos.map((c, i) => (
                <div key={`${c.rotulo}-${i}`} className="grid grid-cols-[150px_1fr] gap-3 py-2.5 text-sm">
                  <dt className="text-xs font-medium uppercase tracking-wide text-cinza">{c.rotulo}</dt>
                  <dd className="break-words">
                    {/^https?:\/\//.test(c.valor) ? (
                      <a href={c.valor} target="_blank" rel="noreferrer" className="link">
                        Abrir link
                      </a>
                    ) : (
                      c.valor || <span className="text-tenue">—</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </aside>
    </div>
  );
}
