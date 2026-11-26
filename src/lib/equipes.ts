import "server-only";
import { banco } from "./banco";
import { chaveNome } from "./texto";
import type { Venda } from "./planilha";
import type { LinhaMeta } from "./metas";
import type { Sessao } from "./sessao";
import type { Alocacao, Equipe, Vendedor } from "./tipos";

/**
 * Equipes, vendedores e alocações (quem está em qual equipe, com qual meta,
 * em quais ciclos).
 *
 * A pergunta "quem estava na equipe da Fernanda em Dezembro/2026, e com qual
 * meta?" é sempre respondida pelas alocações que valiam NAQUELE ciclo — por
 * isso sair da equipe ou mudar a meta não apaga o passado.
 *
 * O vendedor é ligado às vendas por qualquer um dos nomes dele na planilha
 * (coluna OPERADOR(A)), sem diferença de acento, maiúscula ou espaço duplo.
 */

export type Estrutura = {
  equipes: Equipe[];
  vendedores: Vendedor[];
  alocacoes: Alocacao[];
};

export async function carregarEstrutura(): Promise<Estrutura> {
  const [e, v, a] = await Promise.all([
    banco().from("equipes").select("id, nome, nome_planilha, ativa").order("nome"),
    banco().from("vendedores").select("id, nome, nomes_planilha").order("nome"),
    banco()
      .from("alocacoes")
      .select("id, vendedor_id, equipe_id, meta, ciclo_inicio, ciclo_fim")
      .order("ciclo_inicio"),
  ]);
  for (const r of [e, v, a]) if (r.error) throw new Error(`Erro ao ler as equipes: ${r.error.message}`);

  return {
    equipes: (e.data ?? []) as Equipe[],
    vendedores: (v.data ?? []) as Vendedor[],
    alocacoes: (a.data ?? []).map((x) => ({ ...x, meta: Number(x.meta) })) as Alocacao[],
  };
}

/** A alocação vale no ciclo? */
export function valeNoCiclo(a: Pick<Alocacao, "ciclo_inicio" | "ciclo_fim">, ciclo: string): boolean {
  return a.ciclo_inicio <= ciclo && (a.ciclo_fim === null || a.ciclo_fim >= ciclo);
}

/** Supervisão vê só a própria equipe; master e diretoria veem as ativas. */
export function equipesVisiveis(est: Estrutura, s: Sessao): Equipe[] {
  if (s.gestor) return est.equipes.filter((e) => e.ativa);
  return est.equipes.filter((e) => e.id === s.equipeId);
}

/** Mapa "nome da planilha (normalizado)" → vendedor. */
export function indiceDeNomes(vendedores: Vendedor[]): Map<string, Vendedor> {
  const m = new Map<string, Vendedor>();
  for (const v of vendedores) {
    m.set(chaveNome(v.nome), v);
    for (const n of v.nomes_planilha) m.set(chaveNome(n), v);
  }
  return m;
}

export type MembroNoCiclo = { alocacao: Alocacao; vendedor: Vendedor };

/** Quem estava na equipe naquele ciclo. */
export function membrosNoCiclo(est: Estrutura, equipeId: string, ciclo: string): MembroNoCiclo[] {
  const porId = new Map(est.vendedores.map((v) => [v.id, v]));
  return est.alocacoes
    .filter((a) => a.equipe_id === equipeId && valeNoCiclo(a, ciclo))
    .map((a) => ({ alocacao: a, vendedor: porId.get(a.vendedor_id)! }))
    .filter((m) => m.vendedor)
    .sort((x, y) => x.vendedor.nome.localeCompare(y.vendedor.nome, "pt-BR"));
}

export function ehCancelada(v: Pick<Venda, "status">): boolean {
  return v.status.includes("CANCEL");
}

/**
 * Linhas de meta da equipe no ciclo: uma por vendedor que estava nela, com a
 * meta daquele ciclo, o realizado (vendas não canceladas do ciclo) e o
 * cancelado à parte. `vendasDoCiclo` já vem cortada nas datas do ciclo.
 */
export function linhasDeMeta(
  est: Estrutura,
  equipeId: string,
  ciclo: string,
  vendasDoCiclo: Venda[]
): LinhaMeta[] {
  const membros = membrosNoCiclo(est, equipeId, ciclo);
  const indice = indiceDeNomes(membros.map((m) => m.vendedor));
  const linhas = new Map<string, LinhaMeta>(
    membros.map((m) => [
      m.vendedor.id,
      {
        id: m.vendedor.id,
        nome: m.vendedor.nome,
        meta: m.alocacao.meta,
        realizado: 0,
        contratos: 0,
        cancelado: 0,
        contratosCancelados: 0,
      },
    ])
  );

  for (const venda of vendasDoCiclo) {
    const vendedor = indice.get(chaveNome(venda.operador));
    const linha = vendedor && linhas.get(vendedor.id);
    if (!linha) continue;
    if (ehCancelada(venda)) {
      linha.cancelado += venda.credito;
      linha.contratosCancelados += 1;
    } else {
      linha.realizado += venda.credito;
      linha.contratos += 1;
    }
  }
  return [...linhas.values()].sort((a, b) => b.realizado - a.realizado);
}

/**
 * As vendas que a pessoa pode ver em "Meus clientes".
 * Supervisão: as da coluna SUPERVISÃO com o nome da equipe dela e as de quem
 * já esteve na equipe dela (cobre a planilha com a supervisão escrita errado).
 */
export function vendasDoEscopo(vendas: Venda[], s: Sessao, est: Estrutura): Venda[] {
  if (s.gestor) return vendas;

  const equipe = est.equipes.find((e) => e.id === s.equipeId);
  if (!equipe) return [];

  const idsDaEquipe = new Set(
    est.alocacoes.filter((a) => a.equipe_id === equipe.id).map((a) => a.vendedor_id)
  );
  const nomes = new Set(
    est.vendedores
      .filter((v) => idsDaEquipe.has(v.id))
      .flatMap((v) => [v.nome, ...v.nomes_planilha])
      .map(chaveNome)
  );
  const supervisao = chaveNome(equipe.nome_planilha);

  return vendas.filter(
    (v) => chaveNome(v.supervisao) === supervisao || nomes.has(chaveNome(v.operador))
  );
}
