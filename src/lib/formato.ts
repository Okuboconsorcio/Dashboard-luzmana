/** Uma cota = R$ 60.000. É a unidade em que a equipe fala. */
export const VALOR_DA_COTA = 60_000;

/** Meta padrão de um vendedor: 13 cotas = R$ 780.000. */
export const META_PADRAO = 13 * VALOR_DA_COTA;

/** "R$ 1.234,56" */
export function moeda(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "R$ 780.000" — sem centavos, para painel. */
export function reais(n: number): string {
  return n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

/** "R$ 1,2 mi" / "R$ 350 mil" — para eixo de gráfico. */
export function reaisCurto(n: number): string {
  if (n >= 1_000_000)
    return `R$ ${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (n >= 1000)
    return `R$ ${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return `R$ ${n.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

/** Cotas a partir do crédito: "12,5". */
export function cotasDe(credito: number): string {
  return numero(credito / VALOR_DA_COTA, 2);
}

/** Cotas já calculadas: "13" ou "8,5". */
export function cotas(v: number): string {
  return v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export function numero(v: number, casas = 0): string {
  return v.toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: casas,
  });
}

export function percentual(v: number): string {
  return `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** "2026-11-26" → "26/11/2026" */
export function dataBr(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  if (!a || !m || !d) return iso;
  return `${d}/${m}/${a}`;
}

/** Data e hora em São Paulo: "26/11/2026 14:05". */
export function dataHoraBr(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
