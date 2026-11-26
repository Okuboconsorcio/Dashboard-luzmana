"use client";

import { useMemo, useState } from "react";
import type { Ciclo } from "@/lib/ciclos";
import { VALOR_DA_COTA, dataBr, moeda, numero } from "@/lib/formato";
import Cabecalho from "@/components/cabecalho";
import { Indicador } from "@/components/filtro-periodo";

export type LinhaPrevia = {
  data: string;
  supervisao: string;
  operador: string;
  produto: string;
  cliente: string;
  contrato: string;
  credito: number;
  comissao: string;
};

const unicos = (l: string[]) => [...new Set(l.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

export default function RelatorioClient({
  linhas,
  ciclos,
  periodoPadrao,
  hoje,
  lidaEm,
}: {
  linhas: LinhaPrevia[];
  ciclos: Ciclo[];
  periodoPadrao: { de: string; ate: string };
  hoje: string;
  lidaEm: number;
}) {
  const [de, setDe] = useState(periodoPadrao.de);
  const [ate, setAte] = useState(periodoPadrao.ate);
  const [equipe, setEquipe] = useState("");
  const [comissao, setComissao] = useState("");
  const [emissao, setEmissao] = useState(hoje);

  const equipes = useMemo(() => unicos(linhas.map((l) => l.supervisao)), [linhas]);
  const comissoes = useMemo(() => unicos(linhas.map((l) => l.comissao)), [linhas]);

  const periodoValido = Boolean(de && ate && de <= ate);
  const filtradas = useMemo(
    () =>
      periodoValido
        ? linhas
            .filter(
              (l) =>
                l.data >= de &&
                l.data <= ate &&
                (!equipe || l.supervisao === equipe) &&
                (!comissao || l.comissao === comissao)
            )
            .sort(
              (a, b) =>
                a.supervisao.localeCompare(b.supervisao) ||
                a.operador.localeCompare(b.operador) ||
                a.data.localeCompare(b.data)
            )
        : [],
    [linhas, de, ate, equipe, comissao, periodoValido]
  );

  const credito = filtradas.reduce((s, l) => s + l.credito, 0);
  const parametros = new URLSearchParams({ de, ate, equipe, comissao, emissao }).toString();

  return (
    <div className="flex flex-col gap-5">
      <Cabecalho
        bloco="Relatórios"
        titulo="Fechamento das equipes de vendas"
        resumo="Só entram vendas com STATUS ATIVO. O Excel traz uma aba por supervisão, uma por vendedor e a aba VENDAS TOTAIS."
        lidaEm={lidaEm}
      />

      <div className="painel p-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          <div>
            <label className="rotulo-campo">Atalho: ciclo</label>
            <select
              className="campo"
              value={ciclos.find((c) => c.inicio === de && c.fim === ate)?.chave ?? ""}
              onChange={(e) => {
                const c = ciclos.find((x) => x.chave === e.target.value);
                if (c) {
                  setDe(c.inicio);
                  setAte(c.fim);
                }
              }}
            >
              <option value="">Personalizado</option>
              {ciclos.map((c) => (
                <option key={c.chave} value={c.chave}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="rotulo-campo">Data inicial</label>
            <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="campo" />
          </div>
          <div>
            <label className="rotulo-campo">Data final</label>
            <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="campo" />
          </div>
          <div>
            <label className="rotulo-campo">Equipe / Supervisão</label>
            <select value={equipe} onChange={(e) => setEquipe(e.target.value)} className="campo">
              <option value="">TODAS</option>
              {equipes.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="rotulo-campo">Comissão</label>
            <select value={comissao} onChange={(e) => setComissao(e.target.value)} className="campo">
              <option value="">TODAS</option>
              {comissoes.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="rotulo-campo">Data de emissão</label>
            <input type="date" value={emissao} onChange={(e) => setEmissao(e.target.value)} className="campo" />
          </div>
        </div>
        {!periodoValido && <p className="aviso-erro mt-3">A data inicial não pode ser maior que a data final.</p>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Indicador rotulo="Vendas válidas" valor={numero(filtradas.length)} destaque />
        <Indicador rotulo="Crédito total" valor={moeda(credito)} />
        <Indicador rotulo="Total de cotas" valor={numero(credito / VALOR_DA_COTA, 2)} />
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href={`/relatorios/fechamento?formato=xlsx&${parametros}`}
          aria-disabled={!filtradas.length}
          className={`btn btn-azul ${filtradas.length ? "" : "pointer-events-none opacity-50"}`}
        >
          Baixar relatório em .xlsx
        </a>
        <a
          href={`/relatorios/fechamento?formato=pdf&${parametros}`}
          aria-disabled={!filtradas.length}
          className={`btn btn-preto ${filtradas.length ? "" : "pointer-events-none opacity-50"}`}
        >
          Baixar relatório em .pdf
        </a>
      </div>

      <section className="painel">
        <div className="px-5 pt-5">
          <h2 className="sobrancelha">Prévia do relatório</h2>
          <p className="mt-1 text-xs text-tenue">
            Exibindo {Math.min(300, filtradas.length)} de {numero(filtradas.length)} vendas.
          </p>
        </div>
        <div className="mt-3 max-h-[520px] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="cabecalho-tabela border-y border-linha text-left">
                <th className="px-5 py-2.5">Supervisão</th>
                <th className="px-4 py-2.5">Operador(a)</th>
                <th className="px-4 py-2.5">Produto</th>
                <th className="px-4 py-2.5">Data venda</th>
                <th className="px-4 py-2.5">Cliente</th>
                <th className="px-4 py-2.5">Contrato</th>
                <th className="px-4 py-2.5 text-right">Crédito</th>
                <th className="px-4 py-2.5 text-right">Cotas</th>
                <th className="px-5 py-2.5">Comissão</th>
              </tr>
            </thead>
            <tbody>
              {filtradas.slice(0, 300).map((l, i) => (
                <tr key={`${l.contrato}-${i}`} className="whitespace-nowrap border-b border-linha/70 last:border-0">
                  <td className="px-5 py-2">{l.supervisao}</td>
                  <td className="px-4 py-2">{l.operador}</td>
                  <td className="px-4 py-2">{l.produto}</td>
                  <td className="px-4 py-2 tabular-nums">{dataBr(l.data)}</td>
                  <td className="px-4 py-2">{l.cliente}</td>
                  <td className="px-4 py-2 tabular-nums">{l.contrato}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{moeda(l.credito)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{numero(l.credito / VALOR_DA_COTA, 2)}</td>
                  <td className="px-5 py-2">{l.comissao || "—"}</td>
                </tr>
              ))}
              {filtradas.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-cinza">
                    Nenhuma venda válida com os filtros informados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
