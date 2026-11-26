import "server-only";
import { banco } from "./banco";
import { chaveNome } from "./texto";
import type { Venda } from "./planilha";
import type { LinhaMeta } from "./metas";
import type { Sessao } from "./sessao";
import type { Usuario, Vendedor } from "./tipos";

/**
 * Equipes = supervisoras (logins do tipo "supervisao") e os vendedores que
 * master/diretoria colocam em cada uma, com a meta de cada vendedor.
 *
 * O vendedor é ligado às vendas pelo nome da coluna OPERADOR(A) da planilha
 * (sem diferença de acento ou maiúscula).
 */

export type Equipe = {
  supervisora: Pick<Usuario, "id" | "nome" | "email" | "nome_planilha">;
  vendedores: Vendedor[];
};

export async function carregarEquipes(): Promise<Equipe[]> {
  const [{ data: sups, error: e1 }, { data: vends, error: e2 }] = await Promise.all([
    banco()
      .from("usuarios")
      .select("id, nome, email, nome_planilha")
      .eq("tipo", "supervisao")
      .eq("ativo", true)
      .order("nome"),
    banco().from("vendedores").select("id, nome, supervisora_id, meta").order("nome"),
  ]);
  if (e1) throw new Error(`Erro ao ler supervisoras: ${e1.message}`);
  if (e2) throw new Error(`Erro ao ler vendedores: ${e2.message}`);

  return (sups ?? []).map((s) => ({
    supervisora: s,
    vendedores: (vends ?? [])
      .filter((v) => v.supervisora_id === s.id)
      .map((v) => ({ ...v, meta: Number(v.meta) })),
  }));
}

/** Supervisão vê só a própria equipe; master e diretoria veem todas. */
export function equipesVisiveis(equipes: Equipe[], s: Sessao): Equipe[] {
  return s.gestor ? equipes : equipes.filter((e) => e.supervisora.id === s.id);
}

export function ehCancelada(v: Pick<Venda, "status">): boolean {
  return v.status.includes("CANCEL");
}

/**
 * Linhas de meta da equipe no período: uma por vendedor, com o realizado
 * (vendas não canceladas) e o cancelado à parte.
 */
export function linhasDeMeta(equipe: Equipe, vendas: Venda[]): LinhaMeta[] {
  const porOperador = new Map<string, LinhaMeta>();
  for (const v of equipe.vendedores) {
    porOperador.set(chaveNome(v.nome), {
      id: v.id,
      nome: v.nome,
      meta: v.meta,
      realizado: 0,
      contratos: 0,
      cancelado: 0,
      contratosCancelados: 0,
    });
  }
  for (const venda of vendas) {
    const linha = porOperador.get(chaveNome(venda.operador));
    if (!linha) continue;
    if (ehCancelada(venda)) {
      linha.cancelado += venda.credito;
      linha.contratosCancelados += 1;
    } else {
      linha.realizado += venda.credito;
      linha.contratos += 1;
    }
  }
  return [...porOperador.values()].sort((a, b) => b.realizado - a.realizado);
}

/**
 * As vendas que a pessoa pode ver em "Meus clientes".
 * Supervisão: as da coluna SUPERVISÃO com o nome dela e as dos vendedores da
 * equipe dela (cobre a planilha com a supervisão escrita errado).
 */
export function vendasDoEscopo(
  vendas: Venda[],
  s: Sessao,
  equipes: Equipe[]
): Venda[] {
  if (s.gestor) return vendas;

  const minha = equipes.find((e) => e.supervisora.id === s.id);
  const operadores = new Set((minha?.vendedores ?? []).map((v) => chaveNome(v.nome)));
  const nomes = new Set(
    [s.nomePlanilha, s.nome].filter(Boolean).map((n) => chaveNome(n))
  );

  return vendas.filter(
    (v) => nomes.has(chaveNome(v.supervisao)) || operadores.has(chaveNome(v.operador))
  );
}

/** Nome da equipe para gráficos: o nome da supervisora como está na planilha. */
export function nomeDaEquipe(e: Equipe): string {
  return (e.supervisora.nome_planilha || e.supervisora.nome).toUpperCase();
}
