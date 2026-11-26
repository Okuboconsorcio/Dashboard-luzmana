"use client";

import type { Ciclo } from "@/lib/ciclos";

export type ModoPeriodo = "ciclo" | "datas";

/** "Por ciclo" (20 a 19) ou "Por período" (data inicial e final). */
export default function FiltroPeriodo({
  modo,
  setModo,
  ciclos,
  ciclo,
  setCiclo,
  de,
  setDe,
  ate,
  setAte,
  permitirTodos = false,
}: {
  modo: ModoPeriodo;
  setModo: (m: ModoPeriodo) => void;
  ciclos: Ciclo[];
  ciclo: string;
  setCiclo: (c: string) => void;
  de: string;
  setDe: (v: string) => void;
  ate: string;
  setAte: (v: string) => void;
  permitirTodos?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex rounded-lg border border-linha bg-papel p-0.5">
        {(
          [
            ["ciclo", "Por ciclo"],
            ["datas", "Por período"],
          ] as const
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setModo(valor)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              modo === valor ? "bg-tinta text-white" : "text-cinza hover:text-tinta"
            }`}
          >
            {rotulo}
          </button>
        ))}
      </div>

      {modo === "ciclo" ? (
        <div className="min-w-[180px]">
          <label className="rotulo-campo">Ciclo</label>
          <select value={ciclo} onChange={(e) => setCiclo(e.target.value)} className="campo">
            {permitirTodos && <option value="">Todos os ciclos</option>}
            {ciclos.map((c) => (
              <option key={c.chave} value={c.chave}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <>
          <div>
            <label className="rotulo-campo">Data inicial</label>
            <input type="date" value={de} onChange={(e) => setDe(e.target.value)} className="campo" />
          </div>
          <div>
            <label className="rotulo-campo">Data final</label>
            <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} className="campo" />
          </div>
        </>
      )}
    </div>
  );
}

export function Seletor({
  rotulo,
  valor,
  aoMudar,
  opcoes,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  opcoes: string[];
}) {
  return (
    <div>
      <label className="rotulo-campo">{rotulo}</label>
      <select value={valor} onChange={(e) => aoMudar(e.target.value)} className="campo">
        <option value="">Todos</option>
        {opcoes.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Indicador({
  rotulo,
  valor,
  nota,
  destaque,
}: {
  rotulo: string;
  valor: string;
  nota?: string;
  destaque?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        destaque ? "border-azul bg-azul text-white" : "border-linha bg-white"
      }`}
    >
      <p className={`text-xs font-medium ${destaque ? "text-white/75" : "text-cinza"}`}>{rotulo}</p>
      <p className={`numero mt-1 ${destaque ? "text-[1.45rem]" : "text-[1.25rem]"}`}>{valor}</p>
      {nota && (
        <p className={`mt-0.5 text-[0.7rem] ${destaque ? "text-white/65" : "text-tenue"}`}>{nota}</p>
      )}
    </div>
  );
}
