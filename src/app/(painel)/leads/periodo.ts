import { cicloAtual, hojeIso } from "@/lib/ciclos";
import type { Atalho } from "./filtro-datas";

/** A captação própria da Luzmana começou em 18/11/2026. */
export const INICIO_CAPTACAO = "2026-11-18";

type Params = Record<string, string | string[] | undefined>;

function dataValida(v: string | string[] | undefined): string | null {
  const s = Array.isArray(v) ? v[0] : v;
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

export function somarDias(iso: string, dias: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Lê ?inicio=&fim= do endereço; sem eles, os últimos `diasPadrao` dias (não antes do começo da captação). */
export function lerPeriodo(params: Params, diasPadrao: number) {
  const hoje = hojeIso();
  let fim = dataValida(params.fim) ?? hoje;
  let inicio = dataValida(params.inicio) ?? somarDias(fim, -(diasPadrao - 1));
  if (inicio > fim) [inicio, fim] = [fim, inicio];
  if (!dataValida(params.inicio) && inicio < INICIO_CAPTACAO) inicio = INICIO_CAPTACAO;
  return { inicio, fim, hoje };
}

export function atalhos(hoje: string): Atalho[] {
  const ciclo = cicloAtual();
  const mes = ciclo.nome.split("/")[0].toLowerCase();
  return [
    { rotulo: "7 dias", inicio: somarDias(hoje, -6), fim: hoje },
    { rotulo: "30 dias", inicio: somarDias(hoje, -29), fim: hoje },
    { rotulo: `Ciclo ${mes}`, inicio: ciclo.inicio, fim: hoje < ciclo.fim ? hoje : ciclo.fim },
    { rotulo: "Desde o início", inicio: INICIO_CAPTACAO, fim: hoje },
  ];
}
