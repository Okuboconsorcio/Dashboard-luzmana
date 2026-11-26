"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import type { Vendedor } from "@/lib/tipos";
import type { LinhaMeta } from "@/lib/metas";
import { VALOR_DA_COTA, cotas, reais } from "@/lib/formato";
import {
  adicionarVendedor,
  alterarMeta,
  moverVendedor,
  removerVendedor,
  type Estado,
} from "./actions";

/** Quadro de master/diretoria para montar a equipe e ajustar as metas. */
export default function GestaoEquipe({
  supervisora,
  vendedores,
  linhas,
  outrasEquipes,
  sugestoes,
}: {
  supervisora: { id: string; nome: string };
  vendedores: Vendedor[];
  linhas: LinhaMeta[];
  outrasEquipes: { id: string; nome: string }[];
  sugestoes: string[];
}) {
  const realizado = new Map(linhas.map((l) => [l.id, l]));
  const metaEquipe = vendedores.reduce((s, v) => s + v.meta, 0);

  return (
    <section className="painel">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
        <h3 className="sobrancelha">Vendedores e metas</h3>
        <p className="text-xs text-cinza">
          Meta da equipe: <span className="numero text-tinta">{reais(metaEquipe)}</span> (
          {cotas(metaEquipe / VALOR_DA_COTA)} cotas)
        </p>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="cabecalho-tabela border-y border-linha text-left">
              <th className="px-5 py-2">Vendedor</th>
              <th className="px-3 py-2 text-right">Realizado</th>
              <th className="px-3 py-2 text-right">Meta (cotas)</th>
              <th className="px-3 py-2">Equipe</th>
              <th className="px-5 py-2" />
            </tr>
          </thead>
          <tbody>
            {vendedores.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-6 text-center text-cinza">
                  Nenhum vendedor nesta equipe.
                </td>
              </tr>
            )}
            {vendedores.map((v) => (
              <LinhaVendedor
                key={v.id}
                vendedor={v}
                linha={realizado.get(v.id)}
                supervisora={supervisora}
                outrasEquipes={outrasEquipes}
              />
            ))}
          </tbody>
        </table>
      </div>

      <NovoVendedor supervisoraId={supervisora.id} sugestoes={sugestoes} />
    </section>
  );
}

function LinhaVendedor({
  vendedor,
  linha,
  supervisora,
  outrasEquipes,
}: {
  vendedor: Vendedor;
  linha?: LinhaMeta;
  supervisora: { id: string; nome: string };
  outrasEquipes: { id: string; nome: string }[];
}) {
  const cotasAtuais = String(vendedor.meta / VALOR_DA_COTA).replace(".", ",");
  const [valor, setValor] = useState(cotasAtuais);
  const [erro, setErro] = useState("");
  const [pendente, iniciar] = useTransition();
  const pct = linha && linha.meta > 0 ? (linha.realizado / linha.meta) * 100 : 0;

  function salvar() {
    if (valor === cotasAtuais) return;
    iniciar(async () => {
      const r = await alterarMeta(vendedor.id, valor);
      setErro(r.erro ?? "");
      if (r.erro) setValor(cotasAtuais);
    });
  }

  return (
    <tr className={`border-b border-linha/70 last:border-0 ${pendente ? "opacity-50" : ""}`}>
      <td className="px-5 py-2.5 font-medium">{vendedor.nome}</td>
      <td className="px-3 py-2.5 text-right">
        <span className="numero">{reais(linha?.realizado ?? 0)}</span>
        <span className="block text-xs text-tenue">{Math.round(pct)}% da meta</span>
      </td>
      <td className="px-3 py-2.5 text-right">
        <input
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onBlur={salvar}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          inputMode="decimal"
          aria-label={`Meta de ${vendedor.nome} em cotas`}
          className="campo !w-20 text-right"
        />
        <span className="block text-xs text-tenue">{reais(vendedor.meta)}</span>
        {erro && <span className="block text-xs text-red-700">{erro}</span>}
      </td>
      <td className="px-3 py-2.5">
        <select
          value={supervisora.id}
          disabled={outrasEquipes.length === 0}
          onChange={(e) => {
            const destino = outrasEquipes.find((o) => o.id === e.target.value);
            if (destino && confirm(`Passar ${vendedor.nome} para a equipe de ${destino.nome}?`)) {
              iniciar(async () => {
                await moverVendedor(vendedor.id, destino.id);
              });
            }
          }}
          className="campo !w-auto !py-1.5 text-xs"
          aria-label={`Equipe de ${vendedor.nome}`}
        >
          <option value={supervisora.id}>{supervisora.nome}</option>
          {outrasEquipes.map((o) => (
            <option key={o.id} value={o.id}>
              {o.nome}
            </option>
          ))}
        </select>
      </td>
      <td className="px-5 py-2.5 text-right">
        <button
          onClick={() => {
            if (confirm(`Remover ${vendedor.nome} da equipe? As vendas continuam na planilha.`)) {
              iniciar(() => removerVendedor(vendedor.id));
            }
          }}
          className="text-xs font-medium text-red-700 hover:underline"
        >
          Remover
        </button>
      </td>
    </tr>
  );
}

function NovoVendedor({ supervisoraId, sugestoes }: { supervisoraId: string; sugestoes: string[] }) {
  const [estado, acao, enviando] = useActionState<Estado, FormData>(adicionarVendedor, {});
  const form = useRef<HTMLFormElement>(null);
  const lista = useId();

  useEffect(() => {
    if (estado.ok) form.current?.reset();
  }, [estado]);

  return (
    <form
      ref={form}
      action={acao}
      className="flex flex-wrap items-end gap-2 border-t border-linha px-5 py-4"
    >
      <input type="hidden" name="supervisora_id" value={supervisoraId} />
      <div className="min-w-[220px] flex-1">
        <label className="rotulo-campo">Adicionar vendedor (nome como está na planilha)</label>
        <input name="nome" list={lista} required className="campo" placeholder="Ex.: ANA SABINO" />
        <datalist id={lista}>
          {sugestoes.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <div>
        <label className="rotulo-campo">Meta (cotas)</label>
        <input name="cotas" defaultValue="13" inputMode="decimal" className="campo !w-24 text-right" />
      </div>
      <button disabled={enviando} className="btn btn-azul">
        {enviando ? "Adicionando…" : "Adicionar"}
      </button>
      {estado.erro && <p className="aviso-erro w-full">{estado.erro}</p>}
    </form>
  );
}
