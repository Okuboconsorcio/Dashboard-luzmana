/**
 * Ciclo de vendas da Okubo: começa no dia 20 e termina no dia 19 do
 * mês seguinte. O ciclo leva o nome do mês em que termina — ou seja,
 * 20/07 a 19/08 é o "ciclo agosto".
 */

export type Ciclo = {
  /** Identificador estável, no formato AAAA-MM do mês final. */
  chave: string;
  /** Rótulo exibido, ex.: "Agosto/2026". */
  nome: string;
  /** Primeiro dia do ciclo (ISO, inclusive). */
  inicio: string;
  /** Último dia do ciclo (ISO, inclusive). */
  fim: string;
};

const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Monta o ciclo que termina no mês/ano informados (mês de 1 a 12). */
export function cicloPorMesFinal(ano: number, mes: number): Ciclo {
  const anoInicio = mes === 1 ? ano - 1 : ano;
  const mesInicio = mes === 1 ? 12 : mes - 1;

  return {
    chave: `${ano}-${pad(mes)}`,
    nome: `${MESES[mes - 1]}/${ano}`,
    inicio: `${anoInicio}-${pad(mesInicio)}-20`,
    fim: `${ano}-${pad(mes)}-19`,
  };
}

/** Ciclo que contém a data informada (ISO AAAA-MM-DD). */
export function cicloDaData(iso: string): Ciclo {
  const ano = Number(iso.slice(0, 4));
  const mes = Number(iso.slice(5, 7));
  const dia = Number(iso.slice(8, 10));

  // Do dia 20 em diante já pertence ao ciclo que fecha no mês seguinte.
  if (dia >= 20) {
    return mes === 12
      ? cicloPorMesFinal(ano + 1, 1)
      : cicloPorMesFinal(ano, mes + 1);
  }
  return cicloPorMesFinal(ano, mes);
}

/** Data de hoje em ISO, no fuso de São Paulo. */
export function hojeIso(): string {
  return new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Sao_Paulo",
  });
}

export function cicloAtual(): Ciclo {
  return cicloDaData(hojeIso());
}

/** Lista o ciclo atual e os anteriores, do mais recente para o mais antigo. */
export function listarCiclos(quantidade = 14): Ciclo[] {
  const atual = cicloAtual();
  const ano = Number(atual.chave.slice(0, 4));
  const mes = Number(atual.chave.slice(5, 7));

  const ciclos: Ciclo[] = [];
  for (let i = 0; i < quantidade; i++) {
    let m = mes - i;
    let a = ano;
    while (m <= 0) {
      m += 12;
      a -= 1;
    }
    ciclos.push(cicloPorMesFinal(a, m));
  }
  return ciclos;
}

// ─── Dias úteis ────────────────────────────────────────────────────────────────
//
// A equipe só trabalha em dia útil, então o andamento do ciclo é contado assim:
// sábado, domingo e feriado não entram. Isso muda bastante — o ciclo que fecha em
// setembro, por exemplo, tem o 7 de setembro no meio.
//
// Os feriados aqui são os **nacionais**. Feriado de cidade ou de estado varia
// demais para caber numa lista fixa; se algum fizer falta, é só acrescentar.

/**
 * Domingo de Páscoa do ano (algoritmo de Meeus/Butcher).
 *
 * Serve para os feriados que andam com ela: Carnaval, Sexta-feira Santa e
 * Corpus Christi.
 */
function domingoDePascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(Date.UTC(ano, mes - 1, dia));
}

function isoDe(data: Date): string {
  return data.toISOString().slice(0, 10);
}

function somarDias(data: Date, dias: number): Date {
  const nova = new Date(data);
  nova.setUTCDate(nova.getUTCDate() + dias);
  return nova;
}

const cacheFeriados = new Map<number, Set<string>>();

/** Feriados nacionais do ano, em ISO. Inclui os que andam com a Páscoa. */
export function feriadosNacionais(ano: number): Set<string> {
  const guardado = cacheFeriados.get(ano);
  if (guardado) return guardado;

  const pascoa = domingoDePascoa(ano);

  const feriados = new Set<string>([
    `${ano}-01-01`, // Confraternização Universal
    `${ano}-04-21`, // Tiradentes
    `${ano}-05-01`, // Dia do Trabalho
    `${ano}-09-07`, // Independência
    `${ano}-10-12`, // Nossa Senhora Aparecida
    `${ano}-11-02`, // Finados
    `${ano}-11-15`, // Proclamação da República
    `${ano}-11-20`, // Consciência Negra (nacional desde 2024)
    `${ano}-12-25`, // Natal

    // Andam com a Páscoa. Carnaval e Corpus Christi são ponto facultativo no
    // calendário federal, mas o comércio para — por isso entram aqui.
    isoDe(somarDias(pascoa, -48)), // Carnaval, segunda
    isoDe(somarDias(pascoa, -47)), // Carnaval, terça
    isoDe(somarDias(pascoa, -2)), // Sexta-feira Santa
    isoDe(somarDias(pascoa, 60)), // Corpus Christi
  ]);

  cacheFeriados.set(ano, feriados);
  return feriados;
}

/** Dia útil é de segunda a sexta, fora feriado nacional. */
export function ehDiaUtil(iso: string): boolean {
  const data = new Date(`${iso}T12:00:00Z`);
  const diaDaSemana = data.getUTCDay();

  if (diaDaSemana === 0 || diaDaSemana === 6) return false;

  return !feriadosNacionais(Number(iso.slice(0, 4))).has(iso);
}

/** Os dias úteis do período, em ordem, incluindo as duas pontas. */
export function diasUteisEntre(de: string, ate: string): string[] {
  const uteis: string[] = [];
  let atual = new Date(`${de}T12:00:00Z`);
  const fim = new Date(`${ate}T12:00:00Z`);

  while (atual <= fim) {
    const iso = isoDe(atual);
    if (ehDiaUtil(iso)) uteis.push(iso);
    atual = somarDias(atual, 1);
  }

  return uteis;
}

/**
 * Horas entre dois instantes, **sem contar** sábado, domingo e feriado.
 *
 * É a medida dos indicadores de chamado. Sem descontar o fim de semana, um
 * chamado aberto sexta às 17h e respondido segunda às 9h apareceria como 64
 * horas de demora — e o número acusaria alguém que respondeu na primeira hora
 * útil disponível.
 *
 * Um dia não útil simplesmente não conta: contribui zero.
 */
export function horasUteisEntre(de: Date, ate: Date): number {
  if (ate <= de) return 0;

  const HORA = 3600000;
  const diaDe = de.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const diaAte = ate.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

  // Mesmo dia: ou conta inteiro, ou não conta nada.
  if (diaDe === diaAte) {
    return ehDiaUtil(diaDe) ? (ate.getTime() - de.getTime()) / HORA : 0;
  }

  const fimDoPrimeiroDia = new Date(`${diaDe}T00:00:00-03:00`);
  fimDoPrimeiroDia.setDate(fimDoPrimeiroDia.getDate() + 1);

  const inicioDoUltimoDia = new Date(`${diaAte}T00:00:00-03:00`);

  let horas = 0;

  if (ehDiaUtil(diaDe)) {
    horas += (fimDoPrimeiroDia.getTime() - de.getTime()) / HORA;
  }
  if (ehDiaUtil(diaAte)) {
    horas += (ate.getTime() - inicioDoUltimoDia.getTime()) / HORA;
  }

  // Os dias inteiros do meio, 24h cada um que for útil.
  const doMeio = diasUteisEntre(diaDe, diaAte).filter(
    (dia) => dia !== diaDe && dia !== diaAte
  );

  return horas + doMeio.length * 24;
}

/** "3h20" / "2 dias úteis" — o jeito que a pessoa lê um tempo de resposta. */
export function formatarHorasUteis(horas: number): string {
  if (!Number.isFinite(horas) || horas <= 0) return "—";
  if (horas < 1) return `${Math.round(horas * 60)}min`;
  if (horas < 24) {
    const h = Math.floor(horas);
    const m = Math.round((horas - h) * 60);
    return m > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  }
  const dias = horas / 24;
  const arredondado = dias < 10 ? Math.round(dias * 10) / 10 : Math.round(dias);
  return `${String(arredondado).replace(".", ",")} dia${arredondado === 1 ? "" : "s"} úteis`;
}

// ─── Aritmética de ciclo pela chave ("AAAA-MM") ────────────────────────────────

/** "2026-12" → "2026-11". */
export function cicloAnterior(chave: string): string {
  const ano = Number(chave.slice(0, 4));
  const mes = Number(chave.slice(5, 7));
  return mes === 1 ? `${ano - 1}-12` : `${ano}-${pad(mes - 1)}`;
}

/** "2026-12" → "2027-01". */
export function cicloSeguinte(chave: string): string {
  const ano = Number(chave.slice(0, 4));
  const mes = Number(chave.slice(5, 7));
  return mes === 12 ? `${ano + 1}-01` : `${ano}-${pad(mes + 1)}`;
}

/** O ciclo pela chave "AAAA-MM". */
export function cicloPorChave(chave: string): Ciclo {
  return cicloPorMesFinal(Number(chave.slice(0, 4)), Number(chave.slice(5, 7)));
}

/** "2026-12" → "Dezembro/2026". */
export function nomeDoCiclo(chave: string): string {
  return cicloPorChave(chave).nome;
}
