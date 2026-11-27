import Link from "next/link";
import { aguardandoQuem, statusExibido, type Chamado } from "@/lib/chamados";
import { dataHoraBr } from "@/lib/formato";

const CORES_STATUS: Record<string, string> = {
  ABERTO: "bg-azul/[0.08] text-azul-escuro ring-azul/25",
  "EM ANÁLISE": "bg-violet-50 text-violet-800 ring-violet-200",
  "AGUARDANDO RESPOSTA": "bg-amber-50 text-amber-900 ring-amber-200",
  ATRASADO: "bg-red-600 text-white ring-red-600",
  RESOLVIDO: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  ENCERRADO: "bg-papel text-cinza ring-linha",
  CANCELADO: "bg-papel text-tenue ring-linha line-through",
};

const CORES_PRIORIDADE: Record<string, string> = {
  URGENTE: "bg-red-50 text-red-800 ring-red-200",
  ALTA: "bg-orange-50 text-orange-800 ring-orange-200",
  MÉDIA: "bg-amber-50 text-amber-900 ring-amber-200",
  BAIXA: "bg-papel text-cinza ring-linha",
};

export function SeloStatus({ chamado }: { chamado: Chamado }) {
  const st = statusExibido(chamado);
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CORES_STATUS[st] ?? ""}`}>
      {st}
    </span>
  );
}

export function SeloPrioridade({ prioridade }: { prioridade: string | null }) {
  if (!prioridade) return <span className="text-xs text-tenue">a definir</span>;
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CORES_PRIORIDADE[prioridade] ?? ""}`}>
      {prioridade}
    </span>
  );
}

/** Lista de chamados; cada linha abre o chamado. */
export function TabelaChamados({
  chamados,
  vazio,
  minhaVez,
}: {
  chamados: Chamado[];
  vazio: string;
  minhaVez?: (c: Chamado) => boolean;
}) {
  return (
    <div className="overflow-x-auto">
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
          {chamados.length === 0 && (
            <tr>
              <td colSpan={7} className="px-5 py-10 text-center text-cinza">
                {vazio}
              </td>
            </tr>
          )}
          {chamados.map((c) => {
            const vez = minhaVez?.(c);
            return (
              <tr key={c.id} className={`border-b border-linha/70 last:border-0 hover:bg-azul/[0.03] ${vez ? "bg-azul/[0.04]" : ""}`}>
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
                <td className="px-4 py-3"><SeloStatus chamado={c} /></td>
                <td className="px-4 py-3"><SeloPrioridade prioridade={c.prioridade} /></td>
                <td className="whitespace-nowrap px-4 py-3 text-cinza">{c.criado_por_nome}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  {vez ? <span className="font-semibold text-azul">Você</span> : aguardandoQuem(c)}
                </td>
                <td className="whitespace-nowrap px-5 py-3 text-cinza">{dataHoraBr(c.atualizado_em)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Kpi({ rotulo, valor, nota, destaque }: { rotulo: string; valor: string; nota?: string; destaque?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${destaque ? "border-azul bg-azul text-white" : "border-linha bg-white"}`}>
      <p className={`text-xs font-medium ${destaque ? "text-white/75" : "text-cinza"}`}>{rotulo}</p>
      <p className="numero mt-1 text-[1.4rem]">{valor}</p>
      {nota && <p className={`mt-0.5 text-[0.7rem] ${destaque ? "text-white/65" : "text-tenue"}`}>{nota}</p>}
    </div>
  );
}
