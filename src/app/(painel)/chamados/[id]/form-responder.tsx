"use client";

import { useActionState, useRef } from "react";
import { PRIORIDADES, STATUS_OPCOES } from "@/lib/chamados";
import { responderChamado, type Estado } from "../actions";
import CampoAnexos from "../campo-anexos";

export default function FormResponder({
  id,
  ehAdm,
  minhaVez,
  statusAtual,
  prioridadeAtual,
  limite,
}: {
  id: number;
  ehAdm: boolean;
  minhaVez: boolean;
  statusAtual: string;
  prioridadeAtual: string | null;
  limite: number;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [estado, acao, enviando] = useActionState<Estado, FormData>(async (anterior, dados) => {
    const r = await responderChamado(anterior, dados);
    if (r.ok) form.current?.reset();
    return r;
  }, {});

  return (
    <form ref={form} action={acao} className="painel flex flex-col gap-4 p-5">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="sobrancelha">Responder</h2>
        {!minhaVez && <p className="text-xs text-tenue">Não é a sua vez, mas você pode complementar o chamado.</p>}
      </div>

      {ehAdm && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="rotulo-campo">Status do chamado</label>
            <select name="status" defaultValue={statusAtual === "ABERTO" ? "EM ANÁLISE" : statusAtual} className="campo">
              {STATUS_OPCOES.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="rotulo-campo">Prioridade (mudar recomeça o prazo)</label>
            <select name="prioridade" defaultValue={prioridadeAtual ?? ""} className="campo">
              <option value="">{prioridadeAtual ? "Manter" : "A definir"}</option>
              {Object.entries(PRIORIDADES).map(([p, dias]) => (
                <option key={p} value={p}>
                  {p} — {dias} {dias === 1 ? "dia" : "dias"}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div>
        <label className="rotulo-campo">Mensagem</label>
        <textarea name="mensagem" required rows={5} maxLength={8000} className="campo" placeholder="Escreva a resposta…" />
      </div>
      <CampoAnexos limite={limite} />

      {estado.erro && <p className="aviso-erro">{estado.erro}</p>}
      {estado.aviso && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{estado.aviso}</p>}
      <div>
        <button disabled={enviando} className="btn btn-azul">
          {enviando ? "Enviando…" : "Enviar resposta"}
        </button>
      </div>
    </form>
  );
}
