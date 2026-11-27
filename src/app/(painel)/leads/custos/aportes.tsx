"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dataBr } from "@/lib/formato";
import type { Aporte } from "@/lib/leads";
import { apagarAporte, lancarAporte } from "./actions";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "1234" → "R$ 12,34" enquanto a pessoa digita. */
function mascararMoeda(texto: string): string {
  const digitos = texto.replace(/\D/g, "").slice(0, 11);
  if (!digitos) return "";
  return brl(Number(digitos) / 100);
}

/** Aportes na conta da Meta: os lidos da Meta e os lançados à mão. */
export default function Aportes({
  aportes,
  podeLancar,
  gasto,
}: {
  aportes: Aporte[];
  podeLancar: boolean;
  gasto: number;
}) {
  const router = useRouter();
  const [data, setData] = useState("");
  const [valor, setValor] = useState("");
  const [obs, setObs] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [salvando, iniciar] = useTransition();
  const total = aportes.reduce((s, a) => s + a.valor, 0);

  function lancar() {
    iniciar(async () => {
      const r = await lancarAporte({ data, valor, observacao: obs });
      setMsg({ ok: r.ok, texto: r.mensagem });
      if (r.ok) {
        setData("");
        setValor("");
        setObs("");
        router.refresh();
      }
    });
  }

  function apagar(id: string) {
    if (!window.confirm("Apagar este aporte?")) return;
    iniciar(async () => {
      const r = await apagarAporte(id);
      setMsg({ ok: r.ok, texto: r.mensagem });
      router.refresh();
    });
  }

  return (
    <section className="painel p-5">
      <h2 className="sobrancelha">Aportes na conta da Meta</h2>
      <p className="mt-1 text-sm text-cinza">
        No período:{" "}
        {aportes.length
          ? `${brl(total)} em ${aportes.length} aporte${aportes.length === 1 ? "" : "s"}`
          : "nenhum aporte"}
        {aportes.length > 0 && gasto > 0 ? ` · gasto ${brl(gasto)} · diferença ${brl(total - gasto)}` : ""}.
      </p>

      {aportes.length > 0 && (
        <ul className="mt-3 flex flex-col divide-y divide-linha/70 rounded-xl border border-linha">
          {aportes.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-3.5 py-2 text-sm">
              <span className="w-24 tabular-nums">{dataBr(a.data)}</span>
              <span className="w-32 font-semibold tabular-nums">{brl(a.valor)}</span>
              <span className="min-w-0 flex-1 truncate text-cinza">{a.observacao ?? ""}</span>
              {a.origem === "META" ? (
                <span
                  className="rounded-full bg-azul/10 px-2.5 py-0.5 text-[0.7rem] font-semibold text-azul"
                  title="Lido automaticamente na conta da Meta"
                >
                  automático
                </span>
              ) : (
                podeLancar && (
                  <button type="button" onClick={() => apagar(a.id)} disabled={salvando} className="btn btn-perigo !px-2.5 !py-1 !text-xs">
                    Apagar
                  </button>
                )
              )}
            </li>
          ))}
        </ul>
      )}

      {podeLancar && (
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <div className="w-40">
            <label htmlFor="ap-data" className="rotulo-campo">Data</label>
            <input id="ap-data" type="date" value={data} onChange={(e) => setData(e.target.value)} className="campo" />
          </div>
          <div className="w-40">
            <label htmlFor="ap-valor" className="rotulo-campo">Valor</label>
            <input
              id="ap-valor"
              inputMode="numeric"
              value={valor}
              onChange={(e) => setValor(mascararMoeda(e.target.value))}
              placeholder="R$ 0,00"
              className="campo"
            />
          </div>
          <div className="min-w-[12rem] flex-1">
            <label htmlFor="ap-obs" className="rotulo-campo">Observação</label>
            <input id="ap-obs" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Opcional" maxLength={200} className="campo" />
          </div>
          <button type="button" onClick={lancar} disabled={salvando} className="btn btn-preto">
            {salvando ? "Salvando…" : "Lançar aporte"}
          </button>
        </div>
      )}
      {msg && <p className={`mt-3 ${msg.ok ? "aviso-ok" : "aviso-erro"}`}>{msg.texto}</p>}
    </section>
  );
}
