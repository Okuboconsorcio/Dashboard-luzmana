import { banco } from "@/lib/banco";
import { exigirSessao } from "@/lib/sessao";
import { lerVendas, type Venda } from "@/lib/planilha";
import { cicloAtual, cicloPorChave, cicloSeguinte, hojeIso, listarCiclos } from "@/lib/ciclos";
import {
  carregarEstrutura,
  equipesVisiveis,
  indiceDeNomes,
  linhasDeMeta,
  membrosNoCiclo,
  valeNoCiclo,
} from "@/lib/equipes";
import { chaveNome } from "@/lib/texto";
import type { EventoHistorico } from "@/lib/tipos";
import Cabecalho from "@/components/cabecalho";
import PainelMeta from "@/components/painel-meta";
import ErroPlanilha from "@/components/erro-planilha";
import GestaoEquipe from "./gestao-equipe";
import SeletorCiclo from "./seletor-ciclo";
import Historico from "./historico";
import NovaEquipe from "./nova-equipe";

export const metadata = { title: "Equipes" };

export default async function EquipesPage({
  searchParams,
}: {
  searchParams: Promise<{ ciclo?: string }>;
}) {
  const s = await exigirSessao();
  const atual = cicloAtual().chave;
  const proximo = cicloSeguinte(atual);
  // Os dois próximos ciclos entram na lista para planejar a equipe com antecedência.
  const ciclos = [cicloPorChave(cicloSeguinte(proximo)), cicloPorChave(proximo), ...listarCiclos(14)];
  const { ciclo: chave } = await searchParams;
  const ciclo = ciclos.find((c) => c.chave === chave) ?? cicloAtual();
  const editavel = s.gestor && ciclo.chave >= atual;
  const hoje = hojeIso();

  const est = await carregarEstrutura();
  const equipes = equipesVisiveis(est, s);

  let erro = "";
  let lidaEm: number | undefined;
  let vendas: Venda[] = [];
  let operadoresPlanilha: string[] = [];
  try {
    const base = await lerVendas();
    lidaEm = base.lidaEm;
    vendas = base.vendas.filter((v) => v.data >= ciclo.inicio && v.data <= ciclo.fim);
    const desde = ciclos[ciclos.length > 5 ? 5 : ciclos.length - 1].inicio;
    operadoresPlanilha = [...new Set(base.vendas.filter((v) => v.data >= desde).map((v) => v.operador))]
      .filter((n) => n && n !== "SEM OPERADOR")
      .sort();
  } catch (e) {
    erro = (e as Error).message;
  }

  // Quem vendeu no ciclo sem estar em nenhuma equipe naquele ciclo.
  const ativosNoCiclo = est.vendedores.filter((v) =>
    est.alocacoes.some((a) => a.vendedor_id === v.id && valeNoCiclo(a, ciclo.chave))
  );
  const indiceAtivos = indiceDeNomes(ativosNoCiclo);
  const semEquipe = new Map<string, { credito: number; supervisao: string }>();
  for (const v of vendas) {
    if (v.operador === "SEM OPERADOR" || indiceAtivos.has(chaveNome(v.operador))) continue;
    const a = semEquipe.get(v.operador) ?? { credito: 0, supervisao: v.supervisao };
    a.credito += v.credito;
    semEquipe.set(v.operador, a);
  }

  // Sugestões no campo "adicionar": vendedores cadastrados fora de equipe no ciclo
  // e nomes da planilha que ainda não são de ninguém.
  const indiceTodos = indiceDeNomes(est.vendedores);
  const sugestoes = [
    ...est.vendedores.filter((v) => !ativosNoCiclo.includes(v)).map((v) => v.nome),
    ...operadoresPlanilha.filter((n) => !indiceTodos.has(chaveNome(n))),
  ];

  let historico: EventoHistorico[] = [];
  if (s.gestor) {
    const { data } = await banco()
      .from("historico_equipes")
      .select("id, quando, autor_nome, acao, vendedor_nome, equipe_nome, ciclo, detalhe")
      .order("quando", { ascending: false })
      .limit(200);
    historico = (data ?? []) as EventoHistorico[];
  }

  return (
    <div className="flex flex-col gap-6">
      <Cabecalho
        bloco="Equipes"
        titulo={s.gestor ? "Equipes de vendas" : "Minha equipe"}
        resumo={
          s.gestor
            ? "Quem está em cada equipe e a meta de cada vendedor, ciclo a ciclo. A meta da supervisora é a soma da equipe."
            : "Andamento da meta da sua equipe no ciclo."
        }
        lidaEm={lidaEm}
        acoes={<SeletorCiclo ciclos={ciclos} atual={ciclo.chave} />}
      />

      {s.gestor && !editavel && (
        <p className="rounded-lg border border-linha bg-white px-4 py-2.5 text-sm text-cinza">
          <strong className="text-tinta">Ciclo {ciclo.nome} já fechou:</strong> a equipe e as metas aparecem como eram e
          não podem ser alteradas. Para mudar, escolha o ciclo atual ou um próximo.
        </p>
      )}
      {s.gestor && ciclo.chave > atual && (
        <p className="rounded-lg border border-azul/30 bg-azul/[0.05] px-4 py-2.5 text-sm text-azul-escuro">
          Você está planejando o ciclo {ciclo.nome}. O que mudar aqui vale a partir dele; o ciclo atual não muda.
        </p>
      )}

      {erro && <ErroPlanilha mensagem={erro} />}

      {equipes.length === 0 && (
        <p className="painel px-5 py-6 text-sm text-cinza">
          {s.gestor
            ? "Nenhuma equipe cadastrada ainda."
            : "Seu login ainda não está ligado a uma equipe. Peça à diretoria para ajustar em Usuários."}
        </p>
      )}

      <div className="grid gap-6 2xl:grid-cols-2">
        {equipes.map((e) => {
          const linhas = linhasDeMeta(est, e.id, ciclo.chave, vendas);
          return (
            <div key={e.id} className="flex flex-col gap-3">
              <PainelMeta
                titulo={`Equipe ${e.nome}`}
                linhas={linhas}
                ciclo={ciclo}
                hoje={hoje}
                mostrarEquipe={!s.gestor}
              />
              {s.gestor && (
                <GestaoEquipe
                  equipe={{ id: e.id, nome: e.nome }}
                  ciclo={ciclo.chave}
                  nomeCiclo={ciclo.nome}
                  editavel={editavel}
                  membros={membrosNoCiclo(est, e.id, ciclo.chave).map((m) => ({
                    alocacaoId: m.alocacao.id,
                    vendedorId: m.vendedor.id,
                    nome: m.vendedor.nome,
                    nomesPlanilha: m.vendedor.nomes_planilha,
                    meta: m.alocacao.meta,
                    desde: m.alocacao.ciclo_inicio,
                    realizado: linhas.find((l) => l.id === m.vendedor.id)?.realizado ?? 0,
                  }))}
                  outrasEquipes={est.equipes
                    .filter((o) => o.id !== e.id && o.ativa)
                    .map((o) => ({ id: o.id, nome: o.nome }))}
                  sugestoes={[...new Set(sugestoes)]}
                />
              )}
            </div>
          );
        })}
      </div>

      {s.gestor && semEquipe.size > 0 && (
        <section className="painel border-amber-200 p-5">
          <h2 className="sobrancelha !text-amber-800">Vendas no ciclo sem vendedor de equipe</h2>
          <p className="mt-1 text-sm text-cinza">
            Estes nomes da coluna OPERADOR(A) venderam em {ciclo.nome} e não batem com ninguém das equipes nesse ciclo,
            então não entram em meta nenhuma. Se for alguém da equipe com o nome escrito diferente, inclua o nome em
            &quot;nomes na planilha&quot; da pessoa.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {[...semEquipe.entries()]
              .sort((a, b) => b[1].credito - a[1].credito)
              .map(([nome, d]) => (
                <li key={nome} className="rounded-full bg-amber-50 px-3 py-1 text-xs text-amber-900">
                  {nome} <span className="text-amber-900/60">· {d.supervisao}</span>
                </li>
              ))}
          </ul>
        </section>
      )}

      {s.gestor && <NovaEquipe />}
      {s.gestor && <Historico eventos={historico} />}
    </div>
  );
}
