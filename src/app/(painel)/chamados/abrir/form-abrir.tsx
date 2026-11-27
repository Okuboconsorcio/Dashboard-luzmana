"use client";

import { useActionState, useState, useTransition } from "react";
import { LIMITE_ANEXOS_BYTES, PRIORIDADES, TIPOS_SOLICITACAO } from "@/lib/chamados";
import { dataBr, moeda } from "@/lib/formato";
import { abrirChamado, buscarVendas, type Estado, type VendaEncontrada } from "../actions";
import CampoAnexos from "../campo-anexos";

export default function FormAbrir({ ehAdm, pessoas }: { ehAdm: boolean; pessoas: { id: string; nome: string }[] }) {
  const [modo, setModo] = useState<"CONTRATO" | "CPF">("CONTRATO");
  const [valor, setValor] = useState("");
  const [achadas, setAchadas] = useState<VendaEncontrada[] | null>(null);
  const [erroBusca, setErroBusca] = useState("");
  const [venda, setVenda] = useState<VendaEncontrada | null>(null);
  const [tipo, setTipo] = useState("");
  const [buscando, iniciar] = useTransition();
  const [estado, acao, enviando] = useActionState<Estado, FormData>(abrirChamado, {});

  function buscar(e: React.FormEvent) {
    e.preventDefault();
    setErroBusca("");
    setVenda(null);
    iniciar(async () => {
      const r = await buscarVendas(modo, valor);
      if ("erro" in r) {
        setErroBusca(r.erro);
        setAchadas(null);
        return;
      }
      setAchadas(r);
      if (r.length === 0) setErroBusca("Não encontrei venda com esses dados (entre as vendas que você pode ver).");
      if (r.length === 1) setVenda(r[0]);
    });
  }

  const escolheDestino = ehAdm || tipo === "OUTROS";

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Venda */}
      <section className="painel p-5">
        <h2 className="sobrancelha">1. Venda do chamado</h2>
        <form onSubmit={buscar} className="mt-3 flex flex-wrap items-end gap-2">
          <div>
            <label className="rotulo-campo">Buscar por</label>
            <select value={modo} onChange={(e) => setModo(e.target.value as "CONTRATO" | "CPF")} className="campo !w-auto">
              <option value="CONTRATO">Contrato</option>
              <option value="CPF">CPF</option>
            </select>
          </div>
          <div className="min-w-[220px] flex-1">
            <label className="rotulo-campo">{modo === "CONTRATO" ? "Número do contrato" : "CPF do cliente"}</label>
            <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="numeric" className="campo" />
          </div>
          <button disabled={buscando} className="btn btn-preto">
            {buscando ? "Buscando…" : "Buscar venda"}
          </button>
        </form>
        {erroBusca && <p className="aviso-erro mt-3">{erroBusca}</p>}

        {achadas && achadas.length > 1 && (
          <div className="mt-3">
            <label className="rotulo-campo">Encontrei {achadas.length} vendas — escolha qual será tratada</label>
            <select
              className="campo"
              value={venda ? String(venda.linha) : ""}
              onChange={(e) => setVenda(achadas.find((v) => String(v.linha) === e.target.value) ?? null)}
            >
              <option value="" disabled>
                Escolha a venda
              </option>
              {achadas.map((v) => (
                <option key={v.linha} value={v.linha}>
                  {v.contrato} — {v.cliente} — {dataBr(v.data)} — {moeda(v.credito)}
                </option>
              ))}
            </select>
          </div>
        )}

        {venda && (
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 rounded-xl bg-papel p-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
            <Dado rotulo="Cliente" valor={venda.cliente} />
            <Dado rotulo="Contrato" valor={venda.contrato} />
            <Dado rotulo="Crédito" valor={moeda(venda.credito)} />
            <Dado rotulo="Data da venda" valor={dataBr(venda.data)} />
            <Dado rotulo="Supervisão" valor={venda.supervisao} />
            <Dado rotulo="Vendedor(a)" valor={venda.operador} />
          </dl>
        )}
      </section>

      {/* 2. Chamado */}
      {venda && (
        <form action={acao} className="painel flex flex-col gap-4 p-5">
          <h2 className="sobrancelha">2. Solicitação</h2>
          <input type="hidden" name="linha" value={venda.linha} />
          <input type="hidden" name="contrato" value={venda.contrato} />

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="rotulo-campo">Tipo de solicitação</label>
              <select name="tipo" required value={tipo} onChange={(e) => setTipo(e.target.value)} className="campo">
                <option value="" disabled>
                  Escolha o tipo
                </option>
                {TIPOS_SOLICITACAO.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            {escolheDestino ? (
              <div>
                <label className="rotulo-campo">Para quem</label>
                <select name="destino_usuario_id" required defaultValue="" className="campo">
                  <option value="" disabled>
                    Escolha a pessoa
                  </option>
                  {pessoas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="self-end rounded-lg bg-azul/[0.06] px-3 py-2 text-sm text-azul-escuro">
                Vai para o ADM (master).
              </p>
            )}
            {ehAdm && (
              <div>
                <label className="rotulo-campo">Prioridade (define o prazo)</label>
                <select name="prioridade" defaultValue="MÉDIA" className="campo">
                  {Object.entries(PRIORIDADES).map(([p, dias]) => (
                    <option key={p} value={p}>
                      {p} — {dias} {dias === 1 ? "dia" : "dias"}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="rotulo-campo">Descrição da solicitação</label>
            <textarea name="descricao" required rows={6} maxLength={8000} className="campo" placeholder="Descreva o chamado…" />
          </div>

          <CampoAnexos limite={LIMITE_ANEXOS_BYTES} />

          {estado.erro && <p className="aviso-erro">{estado.erro}</p>}
          <div>
            <button disabled={enviando} className="btn btn-azul">
              {enviando ? "Abrindo…" : "Abrir chamado"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-cinza">{rotulo}</dt>
      <dd className="font-medium">{valor || "—"}</dd>
    </div>
  );
}
