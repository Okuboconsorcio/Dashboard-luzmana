import { exigirSessao } from "@/lib/sessao";
import { aguardandoQuem, atrasado, finalizado, minhaVez } from "@/lib/chamados";
import { chamadosVisiveis, quem } from "@/lib/chamados-servidor";
import { hojeIso } from "@/lib/ciclos";
import { numero } from "@/lib/formato";
import { Kpi, TabelaChamados } from "./pecas";

export const metadata = { title: "Chamados" };

function tempoMedio(horas: number): string {
  if (!Number.isFinite(horas) || horas <= 0) return "—";
  if (horas < 24) return `${numero(horas, 1)} h`;
  return `${numero(horas / 24, 1)} dias`;
}

export default async function ChamadosInicio() {
  const s = await exigirSessao();
  const q = quem(s);
  const todos = await chamadosVisiveis(s);
  const abertos = todos.filter((c) => !finalizado(c));
  const finalizados = todos.filter(finalizado);
  const atrasados = abertos.filter((c) => atrasado(c));
  const meus = abertos.filter((c) => minhaVez(c, q));
  const hoje = hojeIso();
  const resolvidosHoje = finalizados.filter(
    (c) => c.finalizado_em && new Date(c.finalizado_em).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) === hoje
  );

  const horas = finalizados
    .filter((c) => c.finalizado_em)
    .map((c) => (new Date(c.finalizado_em!).getTime() - new Date(c.criado_em).getTime()) / 3600000);
  const media = horas.length ? horas.reduce((a, b) => a + b, 0) / horas.length : 0;

  const agrupar = (chave: (c: (typeof abertos)[number]) => string) =>
    [...abertos.reduce((m, c) => m.set(chave(c), (m.get(chave(c)) ?? 0) + 1), new Map<string, number>())].sort(
      (a, b) => b[1] - a[1]
    );

  return (
    <div className="flex flex-col gap-5">
      {q.ehAdm ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi rotulo="Aguardando sua resposta" valor={numero(meus.length)} nota="sua vez" destaque />
          <Kpi rotulo="Em aberto (total)" valor={numero(abertos.length)} nota="backlog" />
          <Kpi rotulo="Atrasados" valor={numero(atrasados.length)} nota="fora do prazo" />
          <Kpi rotulo="Tempo médio de fechamento" valor={tempoMedio(media)} nota={`${finalizados.length} finalizados`} />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi rotulo="Aguardando sua resposta" valor={numero(meus.length)} nota="sua vez" destaque />
          <Kpi rotulo="Chamados abertos" valor={numero(abertos.length)} nota="seus e para você" />
          <Kpi rotulo="Atrasados" valor={numero(atrasados.length)} nota="fora do prazo" />
          <Kpi rotulo="Resolvidos hoje" valor={numero(resolvidosHoje.length)} nota="finalizados hoje" />
        </div>
      )}

      <section className="painel">
        <div className="px-5 pt-5">
          <h2 className="sobrancelha">Aguardando sua resposta</h2>
        </div>
        <div className="mt-3">
          <TabelaChamados
            chamados={meus}
            vazio="Nada esperando por você agora."
            minhaVez={() => true}
          />
        </div>
      </section>

      {q.ehAdm && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Resumo titulo="Em aberto por responsável" linhas={agrupar((c) => aguardandoQuem(c))} />
          <Resumo titulo="Em aberto por tipo" linhas={agrupar((c) => c.tipo)} />
        </div>
      )}
    </div>
  );
}

function Resumo({ titulo, linhas }: { titulo: string; linhas: [string, number][] }) {
  const maior = Math.max(1, ...linhas.map((l) => l[1]));
  return (
    <section className="painel p-5">
      <h2 className="sobrancelha">{titulo}</h2>
      {linhas.length === 0 ? (
        <p className="mt-3 text-sm text-cinza">Nenhum chamado em aberto.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2.5">
          {linhas.map(([nome, qtd]) => (
            <li key={nome} className="flex items-center gap-3 text-sm">
              <span className="w-56 shrink-0 truncate">{nome}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-linha">
                <span className="block h-full rounded-full bg-azul" style={{ width: `${(qtd / maior) * 100}%` }} />
              </span>
              <span className="numero w-8 text-right">{qtd}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
