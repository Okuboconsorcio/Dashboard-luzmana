import { cotas, reais } from "@/lib/formato";
import { ritmo, somar, type LinhaMeta } from "@/lib/metas";

/**
 * Andamento da meta de uma equipe no ciclo (mesma leitura do Polaris).
 *
 *  - O risquinho na barra marca onde a equipe deveria estar hoje: 50% no
 *    terceiro dia é ótimo, 50% na véspera é problema.
 *  - Venda cancelada sai da conta e aparece num aviso, para a barra que
 *    encolheu não parecer erro do sistema.
 */
export default function PainelMeta({
  titulo,
  linhas,
  ciclo,
  hoje,
  mostrarEquipe = true,
}: {
  titulo: string;
  linhas: LinhaMeta[];
  ciclo: { nome: string; inicio: string; fim: string };
  hoje: string;
  mostrarEquipe?: boolean;
}) {
  const total = somar(linhas);
  const r = ritmo(total, ciclo, hoje);
  const largura = Math.min(100, Math.max(0, total.percentual));
  const marca = total.meta > 0 ? Math.min(100, (r.esperadoHoje / total.meta) * 100) : 0;

  return (
    <section className="painel overflow-hidden">
      {/* Faixa preta com o número grande */}
      <div className="relative overflow-hidden bg-tinta px-5 pb-5 pt-4 text-white">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div>
            <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-azul-claro">
              {titulo} · ciclo {ciclo.nome}
            </p>
            <p className="numero mt-2 text-[2rem] leading-none">{reais(total.realizado)}</p>
            <p className="mt-1.5 text-[0.8rem] text-white/55">
              {cotas(total.cotasFeitas)} de {cotas(total.cotasMeta)} cotas ·{" "}
              {total.contratos} {total.contratos === 1 ? "contrato" : "contratos"}
            </p>
          </div>
          <div className="text-right">
            <p className={`numero text-[1.8rem] leading-none ${total.bateu ? "text-azul-claro" : ""}`}>
              {Math.round(total.percentual)}%
            </p>
            <p className="mt-1.5 text-[0.8rem] text-white/55">
              {total.meta === 0
                ? "sem meta definida"
                : total.bateu
                  ? "meta batida"
                  : `faltam ${reais(total.falta)}`}
            </p>
          </div>
        </div>

        <div className="relative mt-5 h-2.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="preenche h-full rounded-full bg-gradient-to-r from-azul to-azul-claro"
            style={{ width: `${largura}%` }}
          />
          {marca > 2 && marca < 98 && (
            <span
              className="absolute top-0 h-full w-0.5 bg-white/80"
              style={{ left: `${marca}%` }}
              title="onde a equipe deveria estar hoje"
            />
          )}
        </div>
      </div>

      {/* O que a barra sozinha não conta */}
      <div className="grid divide-y divide-linha border-b border-linha sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Dado rotulo="Meta do ciclo" valor={reais(total.meta)} nota={`${cotas(total.cotasMeta)} cotas`} />
        <Dado
          rotulo={r.diasRestantes > 0 ? "Para bater, por dia útil" : "Ciclo encerrado"}
          valor={total.bateu || total.meta === 0 ? "—" : reais(r.diasRestantes > 0 ? r.porDia : total.falta)}
          nota={
            total.bateu
              ? "meta já alcançada"
              : r.diasRestantes > 0
                ? `${r.diasRestantes} ${r.diasRestantes === 1 ? "dia útil restante" : "dias úteis restantes"}`
                : "o ciclo terminou"
          }
        />
        <Dado
          rotulo="Ritmo"
          valor={total.meta === 0 ? "—" : r.adiantado ? "Em dia" : "Atrasado"}
          cor={total.meta === 0 ? "" : r.adiantado ? "text-emerald-700" : "text-amber-700"}
          nota={`o esperado até hoje era ${reais(r.esperadoHoje)}`}
        />
      </div>

      {total.contratosCancelados > 0 && (
        <p className="border-b border-linha bg-amber-50 px-5 py-2.5 text-[0.78rem] text-amber-900">
          {total.contratosCancelados}{" "}
          {total.contratosCancelados === 1 ? "venda cancelada saiu" : "vendas canceladas saíram"} da
          conta neste ciclo — {reais(total.cancelado)}.
        </p>
      )}

      {mostrarEquipe && (
        <div>
          {linhas.length === 0 ? (
            <p className="px-5 py-4 text-sm text-cinza">
              Nenhum vendedor cadastrado nesta equipe ainda.
            </p>
          ) : (
            linhas.map((l) => <LinhaVendedor key={l.id} linha={l} />)
          )}
        </div>
      )}
    </section>
  );
}

function Dado({
  rotulo,
  valor,
  nota,
  cor = "",
}: {
  rotulo: string;
  valor: string;
  nota: string;
  cor?: string;
}) {
  return (
    <div className="px-5 py-3.5">
      <p className="text-xs text-cinza">{rotulo}</p>
      <p className={`numero mt-0.5 text-[1.05rem] ${cor}`}>{valor}</p>
      <p className="mt-0.5 text-[0.72rem] text-tenue">{nota}</p>
    </div>
  );
}

function LinhaVendedor({ linha }: { linha: LinhaMeta }) {
  const p = somar([linha]);
  const largura = Math.min(100, Math.max(0, p.percentual));
  return (
    <div className="flex items-center gap-3 border-b border-linha/70 px-5 py-2.5 last:border-0">
      <span className="w-40 shrink-0 truncate text-[0.82rem] font-medium sm:w-52">{linha.nome}</span>
      <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-linha">
        <span
          className={`preenche block h-full rounded-full ${p.bateu ? "bg-emerald-600" : "bg-azul"}`}
          style={{ width: `${largura}%` }}
        />
      </span>
      <span className="numero w-12 shrink-0 text-right text-[0.8rem] text-cinza">
        {Math.round(p.percentual)}%
      </span>
      <span className="hidden w-28 shrink-0 text-right text-[0.75rem] text-tenue sm:block">
        {cotas(p.cotasFeitas)} / {cotas(p.cotasMeta)} ct
      </span>
    </div>
  );
}
