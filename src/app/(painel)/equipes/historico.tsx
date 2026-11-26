"use client";

import { useMemo, useState } from "react";
import type { EventoHistorico } from "@/lib/tipos";
import { dataHoraBr } from "@/lib/formato";
import { nomeDoCiclo } from "@/lib/ciclos";

const ACOES: Record<string, { rotulo: string; cor: string }> = {
  entrada: { rotulo: "Entrou", cor: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  saida: { rotulo: "Saiu", cor: "bg-red-50 text-red-800 ring-red-200" },
  meta: { rotulo: "Meta", cor: "bg-azul/[0.07] text-azul-escuro ring-azul/20" },
  troca_equipe: { rotulo: "Trocou de equipe", cor: "bg-amber-50 text-amber-900 ring-amber-200" },
  nomes: { rotulo: "Nomes", cor: "bg-papel text-cinza ring-linha" },
  equipe: { rotulo: "Equipe", cor: "bg-tinta text-white ring-tinta" },
};

/** Registro de tudo que mudou nas equipes: quem, quando, o quê e a partir de qual ciclo. */
export default function Historico({ eventos }: { eventos: EventoHistorico[] }) {
  const [busca, setBusca] = useState("");
  const filtrados = useMemo(() => {
    const t = busca.trim().toLowerCase();
    if (!t) return eventos;
    return eventos.filter((e) =>
      [e.vendedor_nome, e.equipe_nome, e.autor_nome, e.detalhe].some((x) => x?.toLowerCase().includes(t))
    );
  }, [eventos, busca]);

  return (
    <section className="painel">
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="sobrancelha">Histórico das equipes</h2>
          <p className="mt-1 text-xs text-tenue">
            Entradas, saídas, trocas de equipe e mudanças de meta — com quem fez, quando e a partir de qual ciclo.
          </p>
        </div>
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar vendedor ou equipe"
          className="campo max-w-xs"
        />
      </div>
      <div className="mt-3 max-h-[420px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white">
            <tr className="cabecalho-tabela border-y border-linha text-left">
              <th className="px-5 py-2">Quando</th>
              <th className="px-3 py-2">O quê</th>
              <th className="px-3 py-2">Vendedor</th>
              <th className="px-3 py-2">Equipe</th>
              <th className="px-3 py-2">A partir de</th>
              <th className="px-3 py-2">Detalhe</th>
              <th className="px-5 py-2">Feito por</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-cinza">
                  Nada registrado.
                </td>
              </tr>
            )}
            {filtrados.map((e) => {
              const a = ACOES[e.acao] ?? { rotulo: e.acao, cor: "bg-papel text-cinza ring-linha" };
              return (
                <tr key={e.id} className="border-b border-linha/70 last:border-0">
                  <td className="whitespace-nowrap px-5 py-2 text-cinza">{dataHoraBr(e.quando)}</td>
                  <td className="px-3 py-2">
                    <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${a.cor}`}>
                      {a.rotulo}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 font-medium">{e.vendedor_nome ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{e.equipe_nome ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2">{e.ciclo ? nomeDoCiclo(e.ciclo) : "—"}</td>
                  <td className="px-3 py-2 text-cinza">{e.detalhe ?? ""}</td>
                  <td className="whitespace-nowrap px-5 py-2 text-cinza">{e.autor_nome ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
