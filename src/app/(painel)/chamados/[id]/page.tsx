import Link from "next/link";
import { notFound } from "next/navigation";
import { banco } from "@/lib/banco";
import { exigirSessao } from "@/lib/sessao";
import { LIMITE_ANEXOS_BYTES, aguardandoQuem, finalizado, minhaVez, podeVer, statusExibido } from "@/lib/chamados";
import { chamadoPorId, quem } from "@/lib/chamados-servidor";
import { dataBr, dataHoraBr, moeda } from "@/lib/formato";
import { SeloPrioridade, SeloStatus } from "../pecas";
import FormResponder from "./form-responder";

export const metadata = { title: "Chamado" };

type Mensagem = {
  id: number;
  criado_em: string;
  autor_id: string | null;
  autor_nome: string;
  mensagem: string;
  status_novo: string | null;
  prioridade_nova: string | null;
};
type Anexo = { id: string; mensagem_id: number | null; nome: string; tamanho: number };

export default async function ChamadoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aviso?: string; novo?: string }>;
}) {
  const s = await exigirSessao();
  const q = quem(s);
  const { id } = await params;
  const { aviso, novo } = await searchParams;

  const c = /^\d+$/.test(id) ? await chamadoPorId(Number(id)) : null;
  if (!c || !podeVer(c, q)) notFound();

  const [{ data: msgs }, { data: anexos }] = await Promise.all([
    banco()
      .from("chamados_mensagens")
      .select("id, criado_em, autor_id, autor_nome, mensagem, status_novo, prioridade_nova")
      .eq("chamado_id", c.id)
      .order("criado_em"),
    banco().from("chamados_anexos").select("id, mensagem_id, nome, tamanho").eq("chamado_id", c.id).order("criado_em"),
  ]);
  const mensagens = (msgs ?? []) as Mensagem[];
  const anexosPorMsg = new Map<number, Anexo[]>();
  for (const a of (anexos ?? []) as Anexo[]) {
    const k = a.mensagem_id ?? 0;
    anexosPorMsg.set(k, [...(anexosPorMsg.get(k) ?? []), a]);
  }

  const vez = minhaVez(c, q);
  const st = statusExibido(c);

  return (
    <div className="flex flex-col gap-5">
      <Link href="/chamados/caixa" className="link text-sm">
        ← Voltar para a caixa de entrada
      </Link>

      {novo && <p className="aviso-ok">Chamado #{c.id} aberto. Quem recebeu já pode responder.</p>}
      {aviso && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">Chamado salvo, mas {aviso}.</p>}

      {/* Cabeçalho do chamado */}
      <section className="painel overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 bg-tinta px-5 py-4 text-white">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-azul-claro">
              Chamado #{c.id} · {c.tipo}
            </p>
            <h2 className="mt-1 text-xl font-semibold">{c.cliente_nome ?? "—"}</h2>
            <p className="mt-0.5 text-sm text-white/60">
              Aberto por {c.criado_por_nome} em {dataHoraBr(c.criado_em)} · para {c.destino_nome ?? "ADM (master)"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SeloStatus chamado={c} />
            <SeloPrioridade prioridade={c.prioridade} />
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-4 lg:grid-cols-8">
          <Dado rotulo="Contrato" valor={c.contrato} />
          <Dado rotulo="CPF" valor={c.cliente_cpf} />
          <Dado rotulo="Crédito" valor={c.credito ? moeda(c.credito) : null} />
          <Dado rotulo="Data da venda" valor={c.data_venda ? dataBr(c.data_venda) : null} />
          <Dado rotulo="Supervisão" valor={c.supervisao} />
          <Dado rotulo="Vendedor(a)" valor={c.operador} />
          <Dado rotulo="Prazo" valor={c.prazo_limite ? dataHoraBr(c.prazo_limite) : "a definir"} destaque={st === "ATRASADO"} />
          <Dado rotulo="Aguardando" valor={vez ? "Você" : aguardandoQuem(c)} />
        </dl>
      </section>

      {/* Conversa */}
      <section className="painel p-5">
        <h2 className="sobrancelha">Histórico</h2>
        <ol className="mt-4 flex flex-col gap-4">
          {mensagens.map((m) => {
            const minha = m.autor_id === s.id;
            const arquivos = anexosPorMsg.get(m.id) ?? [];
            return (
              <li key={m.id} className={`max-w-3xl rounded-xl border p-4 ${minha ? "ml-auto border-azul/25 bg-azul/[0.04]" : "border-linha bg-white"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold">{m.autor_nome}</p>
                  <p className="text-xs text-tenue">{dataHoraBr(m.criado_em)}</p>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{m.mensagem}</p>
                {(m.status_novo || m.prioridade_nova) && (
                  <p className="mt-2 text-xs text-cinza">
                    {m.status_novo && <>Status → <strong>{m.status_novo}</strong>. </>}
                    {m.prioridade_nova && <>Prioridade → <strong>{m.prioridade_nova}</strong>.</>}
                  </p>
                )}
                {arquivos.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {arquivos.map((a) => (
                      <li key={a.id}>
                        <a
                          href={`/chamados/anexo/${a.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-linha bg-papel px-2.5 py-1 text-xs font-medium hover:border-azul"
                        >
                          📎 {a.nome}
                          <span className="text-tenue">{(a.tamanho / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} KB</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Resposta */}
      {finalizado(c) ? (
        <p className="painel px-5 py-4 text-sm text-cinza">
          Chamado {c.status.toLowerCase()} em {c.finalizado_em ? dataHoraBr(c.finalizado_em) : "—"}. Não recebe mais respostas.
        </p>
      ) : (
        <FormResponder
          id={c.id}
          ehAdm={q.ehAdm}
          minhaVez={vez}
          statusAtual={c.status}
          prioridadeAtual={c.prioridade}
          limite={LIMITE_ANEXOS_BYTES}
        />
      )}
    </div>
  );
}

function Dado({ rotulo, valor, destaque }: { rotulo: string; valor: string | null; destaque?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-cinza">{rotulo}</dt>
      <dd className={`font-medium ${destaque ? "text-red-700" : ""}`}>{valor || "—"}</dd>
    </div>
  );
}
