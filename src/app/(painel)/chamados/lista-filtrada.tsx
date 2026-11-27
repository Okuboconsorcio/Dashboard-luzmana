"use client";

import Link from "next/link";
import { useMemo } from "react";
import { aguardandoQuem, statusExibido, TIPOS_SOLICITACAO, type Chamado } from "@/lib/chamados";
import { dataHoraBr } from "@/lib/formato";
import { chaveNome } from "@/lib/texto";
import { useFiltroLembrado } from "@/lib/filtros-lembrados";

const CORES_STATUS: Record<string, string> = {
  ABERTO: "bg-azul/[0.08] text-azul-escuro ring-azul/25",
  "EM ANÁLISE": "bg-violet-50 text-violet-800 ring-violet-200",
  "AGUARDANDO RESPOSTA": "bg-amber-50 text-amber-900 ring-amber-200",
  ATRASADO: "bg-red-600 text-white ring-red-600",
  RESOLVIDO: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  ENCERRADO: "bg-papel text-cinza ring-linha",
  CANCELADO: "bg-papel text-tenue ring-linha",
};
const CORES_PRIORIDADE: Record<string, string> = {
  URGENTE: "bg-red-50 text-red-800 ring-red-200",
  ALTA: "bg-orange-50 text-orange-800 ring-orange-200",
  MÉDIA: "bg-amber-50 text-amber-900 ring-amber-200",
  BAIXA: "bg-papel text-cinza ring-linha",
};

/** Caixa de entrada / finalizados: busca, filtro por status e tipo, e "só a minha vez". */
export default function ListaFiltrada({
  titulo,
  chamados,
  minhaVezIds,
  vazio,
}: {
  titulo: string;
  chamados: Chamado[];
  minhaVezIds: number[];
  vazio: string;
}) {
  const chave = titulo.startsWith("Chamados em") ? "caixa" : "fin";
  const [busca, setBusca] = useFiltroLembrado(`ch.${chave}.busca`, "");
  const [fStatus, setFStatus] = useFiltroLembrado(`ch.${chave}.status`, "");
  const [fTipo, setFTipo] = useFiltroLembrado(`ch.${chave}.tipo`, "");
  const [soMinha, setSoMinha] = useFiltroLembrado(`ch.${chave}.minha`, false);
  const vez = useMemo(() => new Set(minhaVezIds), [minhaVezIds]);

  const statusDisponiveis = useMemo(() => [...new Set(chamados.map(statusExibido))].sort(), [chamados]);

  const filtrados = useMemo(() => {
    const t = chaveNome(busca);
    return chamados.filter(
      (c) =>
        (!fStatus || statusExibido(c) === fStatus) &&
        (!fTipo || c.tipo === fTipo) &&
        (!soMinha || vez.has(c.id)) &&
        (!t ||
          String(c.id) === t.replace("#", "") ||
          chaveNome(c.cliente_nome).includes(t) ||
          (c.contrato ?? "").includes(t) ||
          chaveNome(c.criado_por_nome).includes(t) ||
          chaveNome(c.operador).includes(t))
    );
  }, [chamados, busca, fStatus, fTipo, soMinha, vez]);

  return (
    <section className="painel">
      <div className="flex flex-wrap items-end gap-3 px-5 pt-5">
        <h2 className="sobrancelha mr-auto">
          {titulo} · {filtrados.length}
        </h2>
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar nº, cliente, contrato, pessoa"
          className="campo !w-64"
        />
        <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} className="campo !w-auto" aria-label="Status">
          <option value="">Todos os status</option>
          {statusDisponiveis.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={fTipo} onChange={(e) => setFTipo(e.target.value)} className="campo !w-auto max-w-[220px]" aria-label="Tipo">
          <option value="">Todos os tipos</option>
          {TIPOS_SOLICITACAO.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        {minhaVezIds.length > 0 && (
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input type="checkbox" checked={soMinha} onChange={(e) => setSoMinha(e.target.checked)} className="h-4 w-4 accent-azul" />
            Só a minha vez
          </label>
        )}
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="cabecalho-tabela border-y border-linha text-left">
              <th className="px-5 py-2.5">#</th>
              <th className="px-4 py-2.5">Cliente / tipo</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Prioridade</th>
              <th className="px-4 py-2.5">Aberto por</th>
              <th className="px-4 py-2.5">Aguardando</th>
              <th className="px-5 py-2.5">Atualizado</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-cinza">
                  {chamados.length === 0 ? vazio : "Nenhum chamado com esses filtros."}
                </td>
              </tr>
            )}
            {filtrados.map((c) => {
              const st = statusExibido(c);
              const minha = vez.has(c.id);
              return (
                <tr key={c.id} className={`border-b border-linha/70 last:border-0 hover:bg-azul/[0.03] ${minha ? "bg-azul/[0.04]" : ""}`}>
                  <td className="px-5 py-3 font-semibold">
                    <Link href={`/chamados/${c.id}`} className="link">
                      #{c.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/chamados/${c.id}`} className="block">
                      <span className="font-medium">{c.cliente_nome ?? "—"}</span>
                      <span className="block text-xs text-tenue">
                        {c.tipo} · contrato {c.contrato || "—"}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CORES_STATUS[st] ?? ""}`}>
                      {st}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {c.prioridade ? (
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CORES_PRIORIDADE[c.prioridade] ?? ""}`}>
                        {c.prioridade}
                      </span>
                    ) : (
                      <span className="text-xs text-tenue">a definir</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-cinza">{c.criado_por_nome}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {minha ? <span className="font-semibold text-azul">Você</span> : aguardandoQuem(c)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-cinza">{dataHoraBr(c.atualizado_em)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
