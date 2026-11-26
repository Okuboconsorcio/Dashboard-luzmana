"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import { VALOR_DA_COTA, cotas, reais } from "@/lib/formato";
import {
  adicionarVendedor,
  alterarMeta,
  alterarNomes,
  removerVendedor,
  trocarEquipe,
  type Estado,
} from "./actions";

export type Membro = {
  alocacaoId: string;
  vendedorId: string;
  nome: string;
  nomesPlanilha: string[];
  meta: number;
  desde: string;
  realizado: number;
};

const nomeCurtoCiclo = (chave: string) => {
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return `${meses[Number(chave.slice(5, 7)) - 1]}/${chave.slice(2, 4)}`;
};

/** Quadro de master/diretoria: quem está na equipe no ciclo aberto e com qual meta. */
export default function GestaoEquipe({
  equipe,
  ciclo,
  nomeCiclo,
  editavel,
  membros,
  outrasEquipes,
  sugestoes,
}: {
  equipe: { id: string; nome: string };
  ciclo: string;
  nomeCiclo: string;
  editavel: boolean;
  membros: Membro[];
  outrasEquipes: { id: string; nome: string }[];
  sugestoes: string[];
}) {
  const metaEquipe = membros.reduce((s, m) => s + m.meta, 0);
  const [erro, setErro] = useState("");

  return (
    <section className="painel">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-4">
        <h3 className="sobrancelha">Vendedores e metas em {nomeCiclo}</h3>
        <p className="text-xs text-cinza">
          Meta da equipe: <span className="numero text-tinta">{reais(metaEquipe)}</span> (
          {cotas(metaEquipe / VALOR_DA_COTA)} cotas)
        </p>
      </div>
      {editavel && (
        <p className="px-5 pt-1 text-[0.72rem] text-tenue">
          Mudanças valem a partir de {nomeCiclo}; os ciclos anteriores ficam como estavam.
        </p>
      )}
      {erro && <p className="aviso-erro mx-5 mt-3">{erro}</p>}

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="cabecalho-tabela border-y border-linha text-left">
              <th className="px-5 py-2">Vendedor</th>
              <th className="px-3 py-2 text-right">Realizado</th>
              <th className="px-3 py-2 text-right">Meta (cotas)</th>
              {editavel && <th className="px-3 py-2">Equipe</th>}
              {editavel && <th className="px-5 py-2" />}
            </tr>
          </thead>
          <tbody>
            {membros.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-6 text-center text-cinza">
                  Ninguém nesta equipe em {nomeCiclo}.
                </td>
              </tr>
            )}
            {membros.map((m) => (
              <LinhaMembro
                key={m.alocacaoId}
                membro={m}
                equipe={equipe}
                ciclo={ciclo}
                nomeCiclo={nomeCiclo}
                editavel={editavel}
                outrasEquipes={outrasEquipes}
                aoErrar={setErro}
              />
            ))}
          </tbody>
        </table>
      </div>

      {editavel && <NovoVendedor equipeId={equipe.id} ciclo={ciclo} nomeCiclo={nomeCiclo} sugestoes={sugestoes} />}
    </section>
  );
}

function LinhaMembro({
  membro,
  equipe,
  ciclo,
  nomeCiclo,
  editavel,
  outrasEquipes,
  aoErrar,
}: {
  membro: Membro;
  equipe: { id: string; nome: string };
  ciclo: string;
  nomeCiclo: string;
  editavel: boolean;
  outrasEquipes: { id: string; nome: string }[];
  aoErrar: (e: string) => void;
}) {
  const cotasAtuais = String(membro.meta / VALOR_DA_COTA).replace(".", ",");
  const [valor, setValor] = useState(cotasAtuais);
  const [editandoNomes, setEditandoNomes] = useState(false);
  const [nomes, setNomes] = useState(membro.nomesPlanilha.join(", "));
  const [pendente, iniciar] = useTransition();
  const pct = membro.meta > 0 ? (membro.realizado / membro.meta) * 100 : 0;

  const executar = (acao: () => Promise<Estado>, aoFalhar?: () => void) =>
    iniciar(async () => {
      const r = await acao();
      aoErrar(r.erro ?? "");
      if (r.erro) aoFalhar?.();
    });

  return (
    <tr className={`border-b border-linha/70 align-top last:border-0 ${pendente ? "opacity-50" : ""}`}>
      <td className="px-5 py-2.5">
        <span className="font-medium">{membro.nome}</span>
        <span className="block text-[0.7rem] text-tenue">na equipe desde {nomeCurtoCiclo(membro.desde)}</span>
        {editandoNomes ? (
          <div className="mt-1.5 flex flex-col gap-1.5">
            <input
              value={nomes}
              onChange={(e) => setNomes(e.target.value)}
              className="campo !py-1 text-xs"
              aria-label={`Nomes de ${membro.nome} na planilha`}
            />
            <div className="flex gap-2 text-xs">
              <button
                className="link"
                onClick={() =>
                  executar(async () => {
                    const r = await alterarNomes(membro.vendedorId, nomes);
                    if (!r.erro) setEditandoNomes(false);
                    return r;
                  })
                }
              >
                Salvar
              </button>
              <button className="text-cinza hover:underline" onClick={() => setEditandoNomes(false)}>
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <span className="mt-0.5 block text-[0.7rem] text-cinza">
            Na planilha: {membro.nomesPlanilha.join(" · ") || "—"}
            {editavel && (
              <button className="link ml-2" onClick={() => setEditandoNomes(true)}>
                editar
              </button>
            )}
          </span>
        )}
      </td>
      <td className="px-3 py-2.5 text-right">
        <span className="numero">{reais(membro.realizado)}</span>
        <span className="block text-xs text-tenue">{Math.round(pct)}% da meta</span>
      </td>
      <td className="px-3 py-2.5 text-right">
        {editavel ? (
          <input
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            onBlur={() => {
              if (valor !== cotasAtuais)
                executar(() => alterarMeta(membro.alocacaoId, valor, ciclo), () => setValor(cotasAtuais));
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            inputMode="decimal"
            aria-label={`Meta de ${membro.nome} em cotas`}
            className="campo !w-20 text-right"
          />
        ) : (
          <span className="numero">{cotas(membro.meta / VALOR_DA_COTA)}</span>
        )}
        <span className="block text-xs text-tenue">{reais(membro.meta)}</span>
      </td>
      {editavel && (
        <td className="px-3 py-2.5">
          <select
            value={equipe.id}
            disabled={outrasEquipes.length === 0}
            onChange={(e) => {
              const destino = outrasEquipes.find((o) => o.id === e.target.value);
              if (destino && confirm(`Passar ${membro.nome} para a equipe ${destino.nome} a partir de ${nomeCiclo}?`))
                executar(() => trocarEquipe(membro.alocacaoId, destino.id, ciclo));
            }}
            className="campo !w-auto !py-1.5 text-xs"
            aria-label={`Equipe de ${membro.nome}`}
          >
            <option value={equipe.id}>{equipe.nome}</option>
            {outrasEquipes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </td>
      )}
      {editavel && (
        <td className="px-5 py-2.5 text-right">
          <button
            onClick={() => {
              if (
                confirm(
                  `Tirar ${membro.nome} da equipe a partir de ${nomeCiclo}? Os ciclos anteriores continuam com a meta e as vendas dele(a).`
                )
              )
                executar(() => removerVendedor(membro.alocacaoId, ciclo));
            }}
            className="text-xs font-medium text-red-700 hover:underline"
          >
            Tirar da equipe
          </button>
        </td>
      )}
    </tr>
  );
}

function NovoVendedor({
  equipeId,
  ciclo,
  nomeCiclo,
  sugestoes,
}: {
  equipeId: string;
  ciclo: string;
  nomeCiclo: string;
  sugestoes: string[];
}) {
  const [estado, acao, enviando] = useActionState<Estado, FormData>(adicionarVendedor, {});
  const form = useRef<HTMLFormElement>(null);
  const lista = useId();

  useEffect(() => {
    if (estado.ok) form.current?.reset();
  }, [estado]);

  return (
    <form ref={form} action={acao} className="flex flex-wrap items-end gap-2 border-t border-linha px-5 py-4">
      <input type="hidden" name="equipe_id" value={equipeId} />
      <input type="hidden" name="ciclo" value={ciclo} />
      <div className="min-w-[200px] flex-1">
        <label className="rotulo-campo">Adicionar vendedor (a partir de {nomeCiclo})</label>
        <input name="nome" list={lista} required className="campo" placeholder="Nome do vendedor" />
        <datalist id={lista}>
          {sugestoes.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <div className="min-w-[200px] flex-1">
        <label className="rotulo-campo">Outros nomes na planilha (opcional)</label>
        <input name="nomes_planilha" className="campo" placeholder="Ex.: LARISA SANTOS" />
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
