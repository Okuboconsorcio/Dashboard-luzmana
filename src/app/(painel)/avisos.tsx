"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import type { Aviso } from "@/lib/tipos";
import { dataHoraBr } from "@/lib/formato";
import { apagarAviso, criarAviso, fixarAviso, type EstadoAviso } from "./avisos-actions";

export default function Avisos({ avisos, podeEditar }: { avisos: Aviso[]; podeEditar: boolean }) {
  const [abrindo, setAbrindo] = useState(false);

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="sobrancelha">Avisos</h2>
        {podeEditar && !abrindo && (
          <button onClick={() => setAbrindo(true)} className="btn btn-azul !py-1.5 !text-xs">
            + Novo aviso
          </button>
        )}
      </div>

      {podeEditar && abrindo && <NovoAviso aoFechar={() => setAbrindo(false)} />}

      <div className="mt-3 flex flex-col gap-3">
        {avisos.length === 0 && (
          <p className="painel px-5 py-6 text-sm text-cinza">Nenhum aviso publicado.</p>
        )}
        {avisos.map((a) => (
          <CartaoAviso key={a.id} aviso={a} podeEditar={podeEditar} />
        ))}
      </div>
    </section>
  );
}

function CartaoAviso({ aviso, podeEditar }: { aviso: Aviso; podeEditar: boolean }) {
  const [pendente, iniciar] = useTransition();

  return (
    <article
      className={`painel relative px-5 py-4 ${aviso.fixado ? "border-azul/40 ring-1 ring-azul/15" : ""} ${
        pendente ? "opacity-50" : ""
      }`}
    >
      {aviso.fixado && (
        <span className="mb-1.5 inline-block rounded-full bg-azul/10 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wider text-azul">
          Fixado
        </span>
      )}
      <h3 className="font-semibold">{aviso.titulo}</h3>
      {aviso.texto && (
        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-grafite/85">{aviso.texto}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-tenue">
          {aviso.autor_nome ?? "—"} · {dataHoraBr(aviso.criado_em)}
        </p>
        {podeEditar && (
          <div className="flex gap-3 text-xs">
            <button
              className="link"
              onClick={() => iniciar(() => fixarAviso(aviso.id, !aviso.fixado))}
            >
              {aviso.fixado ? "Desafixar" : "Fixar no topo"}
            </button>
            <button
              className="font-medium text-red-700 hover:underline"
              onClick={() => {
                if (confirm(`Apagar o aviso "${aviso.titulo}"?`)) iniciar(() => apagarAviso(aviso.id));
              }}
            >
              Apagar
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function NovoAviso({ aoFechar }: { aoFechar: () => void }) {
  const [estado, acao, enviando] = useActionState<EstadoAviso, FormData>(criarAviso, {});
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.ok) {
      form.current?.reset();
      aoFechar();
    }
  }, [estado, aoFechar]);

  return (
    <form ref={form} action={acao} className="painel mt-3 flex flex-col gap-3 p-5">
      <div>
        <label className="rotulo-campo" htmlFor="titulo">
          Título
        </label>
        <input id="titulo" name="titulo" required maxLength={140} className="campo" />
      </div>
      <div>
        <label className="rotulo-campo" htmlFor="texto">
          Mensagem
        </label>
        <textarea id="texto" name="texto" rows={4} maxLength={4000} className="campo" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="fixado" className="h-4 w-4 accent-azul" />
        Fixar no topo
      </label>
      {estado.erro && <p className="aviso-erro">{estado.erro}</p>}
      <div className="flex gap-2">
        <button disabled={enviando} className="btn btn-azul">
          {enviando ? "Publicando…" : "Publicar para todos"}
        </button>
        <button type="button" onClick={aoFechar} className="btn btn-contorno">
          Cancelar
        </button>
      </div>
    </form>
  );
}
