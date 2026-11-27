"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export type Atalho = { rotulo: string; inicio: string; fim: string };

/** De / Até e atalhos. Muda o endereço (?inicio=&fim=) e a tela recarrega os números. */
export default function FiltroDatas({
  caminho,
  inicio,
  fim,
  hoje,
  atalhos,
  rotuloDe = "De",
}: {
  caminho: string;
  inicio: string;
  fim: string;
  hoje: string;
  atalhos: Atalho[];
  rotuloDe?: string;
}) {
  const router = useRouter();
  const [de, setDe] = useState(inicio);
  const [ate, setAte] = useState(fim);
  const [carregando, iniciar] = useTransition();

  function ir(a: string, b: string) {
    setDe(a);
    setAte(b);
    iniciar(() => router.push(`${caminho}?inicio=${a}&fim=${b}`));
  }

  return (
    <div className="painel flex flex-wrap items-end gap-3 p-4">
      <div className="w-40">
        <label htmlFor="f-de" className="rotulo-campo">{rotuloDe}</label>
        <input id="f-de" type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} className="campo" />
      </div>
      <div className="w-40">
        <label htmlFor="f-ate" className="rotulo-campo">Até</label>
        <input id="f-ate" type="date" value={ate} min={de} max={hoje} onChange={(e) => setAte(e.target.value)} className="campo" />
      </div>
      <button type="button" onClick={() => ir(de, ate)} disabled={!de || !ate} className="btn btn-preto">
        Aplicar
      </button>
      <div className="flex flex-wrap gap-1.5">
        {atalhos.map((a) => (
          <button
            key={a.rotulo}
            type="button"
            onClick={() => ir(a.inicio, a.fim)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              inicio === a.inicio && fim === a.fim
                ? "border-azul bg-azul text-white"
                : "border-linha bg-white text-tinta hover:border-tinta"
            }`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      {carregando && <span className="text-xs text-tenue">Carregando…</span>}
    </div>
  );
}
