import { COR_EIXO, COR_GRADE, COR_OUTRAS, COR_TEXTO, CORES_SERIE } from "@/lib/cores";
import { dataBr, numero } from "@/lib/formato";

/** Pedaços de tela usados no Dashboard e em Custos e resultados. */

export const pct = (v: number) =>
  `${(v * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}%`;

export const brl = (v: number, casas = 0) =>
  v.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });

export const diaCurto = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "Luzmana - Onix 906,46 - Cadastros" → "Onix 906,46". */
export function nomeCurto(nome: string): string {
  return nome.replace(/^Luzmana\s*[-–—]\s*/i, "").replace(/\s*[-–—]\s*Cadastros$/i, "").trim() || nome;
}

export function corDaSerie(i: number): string {
  return CORES_SERIE[i] ?? COR_OUTRAS;
}

export function Indicador({
  rotulo,
  valor,
  nota,
  destaque,
}: {
  rotulo: string;
  valor: string;
  nota?: string;
  destaque?: boolean;
}) {
  return (
    <div className={`painel p-4 ${destaque ? "border-azul/40 ring-1 ring-azul/15" : ""}`}>
      <p className="sobrancelha">{rotulo}</p>
      <p className={`mt-1.5 text-[1.45rem] font-bold leading-tight tabular-nums ${destaque ? "text-azul" : "text-tinta"}`}>
        {valor}
      </p>
      {nota && <p className="mt-0.5 text-xs text-tenue">{nota}</p>}
    </div>
  );
}

export function Legenda({ itens }: { itens: { cor: string; rotulo: string }[] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta">
      {itens.map((i) => (
        <span key={i.rotulo} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: i.cor }} />
          {i.rotulo}
        </span>
      ))}
    </div>
  );
}

export function Barra({ valor, maior, cor, texto }: { valor: number; maior: number; cor: string; texto: string }) {
  return (
    <div className="mt-1 grid grid-cols-[1fr_6.5rem] items-center gap-2">
      <div className="h-2.5 rounded-full bg-tinta/[0.05]">
        <div
          className="h-2.5 rounded-full"
          style={{ width: `${maior > 0 ? (valor / maior) * 100 : 0}%`, background: cor }}
        />
      </div>
      <span className="text-right text-xs tabular-nums text-cinza">{texto}</span>
    </div>
  );
}

/** Linhas: um traço por série, dia no eixo horizontal. */
export function GraficoLinhas({
  dias,
  series,
  formatar = (v: number) => numero(v),
  rotulo,
}: {
  dias: string[];
  series: { nome: string; cor: string; valores: number[] }[];
  formatar?: (v: number) => string;
  rotulo: string;
}) {
  const L = 640;
  const A = 240;
  const m = { e: 56, d: 12, t: 12, b: 28 };
  const maior = Math.max(1, ...series.flatMap((s) => s.valores));
  const passo = Math.pow(10, Math.floor(Math.log10(maior)));
  const teto = Math.ceil(maior / passo) * passo;
  const x = (i: number) =>
    m.e + (dias.length <= 1 ? (L - m.e - m.d) / 2 : (i * (L - m.e - m.d)) / (dias.length - 1));
  const y = (v: number) => m.t + (A - m.t - m.b) * (1 - v / teto);
  const cadaN = Math.max(1, Math.ceil(dias.length / 10));
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((p) => teto * p);

  return (
    <div className="mt-3">
      <svg viewBox={`0 0 ${L} ${A}`} className="h-auto w-full" role="img" aria-label={rotulo}>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={m.e} x2={L - m.d} y1={y(v)} y2={y(v)} stroke={COR_GRADE} strokeWidth="1" />
            <text x={m.e - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill={COR_TEXTO}>
              {formatar(v)}
            </text>
          </g>
        ))}
        <line x1={m.e} x2={L - m.d} y1={A - m.b} y2={A - m.b} stroke={COR_EIXO} />
        {dias.map((d, i) =>
          i % cadaN === 0 || i === dias.length - 1 ? (
            <text key={d} x={x(i)} y={A - 8} textAnchor="middle" fontSize="10" fill={COR_TEXTO}>
              {diaCurto(d)}
            </text>
          ) : null
        )}
        {series.map((s) => (
          <g key={s.nome}>
            <polyline
              fill="none"
              stroke={s.cor}
              strokeWidth="2.4"
              strokeLinejoin="round"
              points={s.valores.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
            />
            {dias.length <= 31 &&
              s.valores.map((v, i) => (
                <circle key={dias[i]} cx={x(i)} cy={y(v)} r="3.2" fill={s.cor}>
                  <title>{`${dataBr(dias[i])} · ${s.nome}: ${formatar(v)}`}</title>
                </circle>
              ))}
          </g>
        ))}
      </svg>
      <Legenda itens={series.map((s) => ({ cor: s.cor, rotulo: s.nome }))} />
    </div>
  );
}

/** Pizza: as 4 maiores com cor; o resto vira "Outras". */
export function Pizza({ fatias, rotulo }: { fatias: { nome: string; valor: number }[]; rotulo: string }) {
  const ordenadas = [...fatias].filter((f) => f.valor > 0).sort((a, b) => b.valor - a.valor);
  const top = ordenadas.slice(0, 4).map((f, i) => ({ ...f, cor: corDaSerie(i) }));
  const resto = ordenadas.slice(4).reduce((s, f) => s + f.valor, 0);
  const lista =
    resto > 0 ? [...top, { nome: `Outras (${ordenadas.length - 4})`, valor: resto, cor: COR_OUTRAS }] : top;
  const total = lista.reduce((s, f) => s + f.valor, 0);
  if (total === 0) return <p className="py-10 text-center text-sm text-cinza">Sem leads no período.</p>;

  const R = 90;
  const C = 100;
  const inicios = lista.map(
    (_, i) => -Math.PI / 2 + (lista.slice(0, i).reduce((s, f) => s + f.valor, 0) / total) * Math.PI * 2
  );
  const arcos = lista.map((f, i) => {
    const a0 = inicios[i];
    const a1 = a0 + (f.valor / total) * Math.PI * 2;
    const p0 = [C + R * Math.cos(a0), C + R * Math.sin(a0)];
    const p1 = [C + R * Math.cos(a1), C + R * Math.sin(a1)];
    const meio = (a0 + a1) / 2;
    const unica = lista.length === 1;
    return {
      ...f,
      fracao: f.valor / total,
      tx: unica ? C : C + R * 0.6 * Math.cos(meio),
      ty: unica ? C : C + R * 0.6 * Math.sin(meio),
      d: `M ${C} ${C} L ${p0[0]} ${p0[1]} A ${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p1[0]} ${p1[1]} Z`,
    };
  });

  return (
    <div className="mt-4 flex flex-wrap items-center gap-8">
      <svg viewBox="0 0 200 200" className="h-52 w-52 shrink-0" role="img" aria-label={rotulo}>
        {arcos.length === 1 ? (
          <circle cx={C} cy={C} r={R} fill={arcos[0].cor} />
        ) : (
          arcos.map((a) => (
            <path key={a.nome} d={a.d} fill={a.cor} stroke="#fff" strokeWidth="2">
              <title>{`${a.nome}: ${numero(a.valor)} (${pct(a.fracao)})`}</title>
            </path>
          ))
        )}
        {arcos.map((a) =>
          a.fracao >= 0.07 ? (
            <text
              key={`t-${a.nome}`}
              x={a.tx}
              y={a.ty + 4}
              textAnchor="middle"
              fontSize="12"
              fontWeight="700"
              fill={a.cor === CORES_SERIE[2] || a.cor === COR_OUTRAS ? "#0b0b0b" : "#fff"}
              pointerEvents="none"
            >
              {Math.round(a.fracao * 100)}%
            </text>
          ) : null
        )}
      </svg>
      <ul className="flex min-w-[220px] flex-1 flex-col gap-2 text-sm">
        {arcos.map((f) => (
          <li key={f.nome} className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 shrink-0 rounded-sm" style={{ background: f.cor }} />
            <span className="min-w-0 flex-1 truncate font-medium">{f.nome}</span>
            <span className="tabular-nums text-tenue">{numero(f.valor)}</span>
            <span className="w-16 text-right font-semibold tabular-nums">{pct(f.fracao)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
