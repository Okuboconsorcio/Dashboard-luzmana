/**
 * Meta de venda por ciclo (mesma regra do Polaris).
 *
 * A meta mora no cadastro do vendedor (painel_luzmana.vendedores.meta), em
 * reais. A meta da supervisora é a soma da equipe — não é guardada.
 * Venda com STATUS "CANCELADO" não conta para a meta; aparece à parte.
 */

import { diasUteisEntre } from "./ciclos";
import { VALOR_DA_COTA } from "./formato";

export type LinhaMeta = {
  id: string;
  nome: string;
  meta: number;
  realizado: number;
  contratos: number;
  cancelado: number;
  contratosCancelados: number;
};

export type Progresso = {
  meta: number;
  realizado: number;
  falta: number;
  /** Passa de 100 quando bate a meta. */
  percentual: number;
  cotasMeta: number;
  cotasFeitas: number;
  contratos: number;
  cancelado: number;
  contratosCancelados: number;
  bateu: boolean;
};

export function somar(linhas: LinhaMeta[]): Progresso {
  const meta = linhas.reduce((s, l) => s + l.meta, 0);
  const realizado = linhas.reduce((s, l) => s + l.realizado, 0);
  return {
    meta,
    realizado,
    falta: Math.max(0, meta - realizado),
    percentual: meta > 0 ? (realizado / meta) * 100 : 0,
    cotasMeta: meta / VALOR_DA_COTA,
    cotasFeitas: realizado / VALOR_DA_COTA,
    contratos: linhas.reduce((s, l) => s + l.contratos, 0),
    cancelado: linhas.reduce((s, l) => s + l.cancelado, 0),
    contratosCancelados: linhas.reduce((s, l) => s + l.contratosCancelados, 0),
    bateu: meta > 0 && realizado >= meta,
  };
}

export type Ritmo = {
  diasRestantes: number;
  porDia: number;
  diasCorridos: number;
  /** Onde a equipe deveria estar hoje para chegar em dia. */
  esperadoHoje: number;
  adiantado: boolean;
};

export function ritmo(
  p: Progresso,
  ciclo: { inicio: string; fim: string },
  hoje: string
): Ritmo {
  const totais = diasUteisEntre(ciclo.inicio, ciclo.fim).length;
  const restantes =
    hoje > ciclo.fim
      ? 0
      : diasUteisEntre(hoje < ciclo.inicio ? ciclo.inicio : hoje, ciclo.fim).length;
  const corridos = Math.max(0, totais - restantes);
  const esperado = totais > 0 ? (p.meta * corridos) / totais : 0;

  return {
    diasRestantes: restantes,
    porDia: restantes > 0 ? p.falta / restantes : 0,
    diasCorridos: corridos,
    esperadoHoje: esperado,
    adiantado: p.realizado >= esperado,
  };
}
