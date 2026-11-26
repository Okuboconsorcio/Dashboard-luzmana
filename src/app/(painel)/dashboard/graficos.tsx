"use client";

import { useState } from "react";
import { COR_EIXO, COR_GRADE, COR_OUTRAS, COR_TEXTO, CORES_SERIE } from "@/lib/cores";
import { dataBr, moeda, percentual, reaisCurto } from "@/lib/formato";

/* ═══ Utilitários ═══════════════════════════════════════════════════════ */

function tetoBonito(maximo: number): number {
  if (maximo <= 0) return 1000;
  const mag = Math.pow(10, Math.floor(Math.log10(maximo)));
  for (const p of [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10]) if (maximo <= mag * p) return mag * p;
  return mag * 10;
}

function corDa(i: number, nome: string) {
  return nome === "Outras" ? COR_OUTRAS : (CORES_SERIE[i] ?? COR_OUTRAS);
}

function Vazio() {
  return <p className="py-12 text-center text-sm text-cinza">Nenhuma venda no período selecionado.</p>;
}

/* ═══ Barras: faturamento por equipe ════════════════════════════════════ */

export function GraficoBarrasEquipes({
  barras,
}: {
  barras: { nome: string; valor: number; contratos: number }[];
}) {
  const [ativa, setAtiva] = useState<number | null>(null);
  const L = 520;
  const A = 280;
  const M = { topo: 28, dir: 8, baixo: 44, esq: 64 };
  const larg = L - M.esq - M.dir;
  const alt = A - M.topo - M.baixo;
  const teto = tetoBonito(Math.max(...barras.map((b) => b.valor), 0));
  const y = (v: number) => M.topo + alt - (v / teto) * alt;
  const passo = barras.length ? larg / barras.length : larg;
  const lb = Math.min(passo * 0.56, 96);

  return (
    <section className="painel p-5">
      <h2 className="sobrancelha">Faturamento por equipe</h2>
      <p className="mt-1 text-xs text-tenue">Crédito total vendido por supervisão no período.</p>
      {barras.length === 0 ? (
        <Vazio />
      ) : (
        <svg viewBox={`0 0 ${L} ${A}`} className="mt-3 w-full" role="img" aria-label="Faturamento por equipe">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <g key={f}>
              <line
                x1={M.esq}
                x2={L - M.dir}
                y1={y(teto * f)}
                y2={y(teto * f)}
                stroke={f === 0 ? COR_EIXO : COR_GRADE}
              />
              <text x={M.esq - 8} y={y(teto * f) + 4} textAnchor="end" fontSize={11} fill={COR_TEXTO}>
                {f === 0 ? "0" : reaisCurto(teto * f)}
              </text>
            </g>
          ))}
          {barras.map((b, i) => {
            const cx = M.esq + passo * i + passo / 2;
            const h = (b.valor / teto) * alt;
            const max = Math.max(10, Math.floor(passo / 7));
            const nome = b.nome.length > max ? `${b.nome.slice(0, max - 1)}…` : b.nome;
            return (
              <g key={b.nome} onMouseEnter={() => setAtiva(i)} onMouseLeave={() => setAtiva(null)}>
                <rect
                  x={cx - lb / 2}
                  y={y(b.valor)}
                  width={lb}
                  height={Math.max(h, 1)}
                  rx={6}
                  fill={corDa(i, b.nome)}
                  opacity={ativa === null || ativa === i ? 1 : 0.45}
                >
                  <title>{`${b.nome}: ${moeda(b.valor)} · ${b.contratos} contratos`}</title>
                </rect>
                <text
                  x={cx}
                  y={y(b.valor) - 8}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill="#0b0b0b"
                >
                  {reaisCurto(b.valor)}
                </text>
                <text x={cx} y={A - 24} textAnchor="middle" fontSize={11} fontWeight={600} fill="#0b0b0b">
                  {nome}
                </text>
                <text x={cx} y={A - 9} textAnchor="middle" fontSize={10} fill={COR_TEXTO}>
                  {b.contratos} contrato{b.contratos === 1 ? "" : "s"}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </section>
  );
}

/* ═══ Pizza: participação de cada equipe ═══════════════════════════════ */

export type Fatia = { nome: string; valor: number };

export function GraficoPizza({ fatias, total }: { fatias: Fatia[]; total: number }) {
  const [ativa, setAtiva] = useState<number | null>(null);
  const T = 220;
  const R = 100;
  const c = T / 2;

  const ponto = (ang: number, r: number) => {
    const rad = ((ang - 90) * Math.PI) / 180;
    return { x: c + r * Math.cos(rad), y: c + r * Math.sin(rad) };
  };

  const arcos: (Fatia & { cor: string; fracao: number; ini: number; fim: number })[] = [];
  fatias.forEach((f, i) => {
    const ini = arcos.length ? arcos[arcos.length - 1].fim : 0;
    const fracao = total > 0 ? f.valor / total : 0;
    arcos.push({ ...f, cor: corDa(i, f.nome), fracao, ini, fim: ini + fracao * 360 });
  });

  const caminho = (ini: number, fim: number, r: number) => {
    const a = ponto(ini, r);
    const b = ponto(fim, r);
    return `M ${c} ${c} L ${a.x} ${a.y} A ${r} ${r} 0 ${fim - ini > 180 ? 1 : 0} 1 ${b.x} ${b.y} Z`;
  };

  return (
    <section className="painel p-5">
      <h2 className="sobrancelha">Participação no crédito vendido</h2>
      <p className="mt-1 text-xs text-tenue">Quanto cada equipe representa do total vendido.</p>
      {total <= 0 ? (
        <Vazio />
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-6">
          <svg viewBox={`0 0 ${T} ${T}`} className="h-[210px] w-[210px] shrink-0" role="img" aria-label="Participação por equipe">
            {arcos.length === 1 ? (
              <circle cx={c} cy={c} r={R} fill={arcos[0].cor} />
            ) : (
              arcos.map((a, i) => (
                <path
                  key={a.nome}
                  d={caminho(a.ini, a.fim, ativa === i ? R + 6 : R)}
                  fill={a.cor}
                  stroke="#fff"
                  strokeWidth={2}
                  onMouseEnter={() => setAtiva(i)}
                  onMouseLeave={() => setAtiva(null)}
                >
                  <title>{`${a.nome}: ${moeda(a.valor)} (${percentual(a.fracao * 100)})`}</title>
                </path>
              ))
            )}
            {/* Percentual dentro da fatia, quando cabe */}
            {arcos.map((a) => {
              if (a.fracao < 0.07) return null;
              const meio = ponto((a.ini + a.fim) / 2, R * 0.62);
              const escuro = a.cor === "#8fa8ff" || a.cor === COR_OUTRAS;
              return (
                <text
                  key={`t-${a.nome}`}
                  x={meio.x}
                  y={meio.y + 4}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={700}
                  fill={escuro ? "#0b0b0b" : "#fff"}
                  pointerEvents="none"
                >
                  {Math.round(a.fracao * 100)}%
                </text>
              );
            })}
          </svg>

          <ul className="flex min-w-[200px] flex-1 flex-col gap-2">
            {arcos.map((a, i) => (
              <li
                key={a.nome}
                onMouseEnter={() => setAtiva(i)}
                onMouseLeave={() => setAtiva(null)}
                className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 ${ativa === i ? "bg-papel" : ""}`}
              >
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: a.cor }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.nome}</span>
                <span className="numero text-sm">{percentual(a.fracao * 100)}</span>
                <span className="hidden text-xs tabular-nums text-tenue sm:inline">{moeda(a.valor)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ═══ Linha: crédito vendido em cada dia útil ═══════════════════════════ */

export type Dia = { data: string; valor: number; contratos: number; util: boolean };

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const diaSemana = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

export function GraficoDiario({ dias }: { dias: Dia[] }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const L = 800;
  const A = 280;
  const M = { topo: 30, dir: 34, baixo: 46, esq: 70 };
  const larg = L - M.esq - M.dir;
  const alt = A - M.topo - M.baixo;

  const teto = tetoBonito(Math.max(...dias.map((d) => d.valor), 0));
  const passo = dias.length > 1 ? larg / (dias.length - 1) : 0;
  const x = (i: number) => (dias.length > 1 ? M.esq + i * passo : M.esq + larg / 2);
  const y = (v: number) => M.topo + alt - (v / teto) * alt;

  const uteis = dias.filter((d) => d.util);
  const media = uteis.length ? uteis.reduce((s, d) => s + d.valor, 0) / uteis.length : 0;
  const total = dias.reduce((s, d) => s + d.valor, 0);
  const iMax = dias.reduce((m, d, i) => (d.valor > dias[m].valor ? i : m), 0);
  const destaque = new Set([iMax, dias.length - 1]);
  const cadaRotulo = Math.max(1, Math.ceil(dias.length / 22));

  const linha = dias.map((d, i) => `${i ? "L" : "M"} ${x(i)} ${y(d.valor)}`).join(" ");
  const area = dias.length
    ? `${linha} L ${x(dias.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`
    : "";

  return (
    <section className="painel p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="sobrancelha">Crédito vendido por dia útil</h2>
          <p className="mt-1 text-xs text-tenue">
            Dias úteis sem venda aparecem com zero, para mostrar o ritmo. A linha tracejada é a média do período.
          </p>
        </div>
        <p className="text-xs text-cinza">
          Média por dia útil: <span className="numero text-tinta">{moeda(media)}</span> · Total:{" "}
          <span className="numero text-tinta">{moeda(total)}</span>
        </p>
      </div>

      {dias.length === 0 ? (
        <Vazio />
      ) : (
        <div className="relative mt-4">
          <svg viewBox={`0 0 ${L} ${A}`} className="w-full" role="img" aria-label="Crédito vendido por dia útil">
            <defs>
              <linearGradient id="area-azul" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#1f4fe0" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#1f4fe0" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <g key={f}>
                <line x1={M.esq} x2={L - M.dir} y1={y(teto * f)} y2={y(teto * f)} stroke={f === 0 ? COR_EIXO : COR_GRADE} />
                <text x={M.esq - 8} y={y(teto * f) + 4} textAnchor="end" fontSize={11} fill={COR_TEXTO}>
                  {f === 0 ? "0" : reaisCurto(teto * f)}
                </text>
              </g>
            ))}

            <path d={area} fill="url(#area-azul)" />
            <path d={linha} fill="none" stroke="#1f4fe0" strokeWidth={3} strokeLinejoin="round" />

            {media > 0 && (
              <g>
                <line
                  x1={M.esq}
                  x2={L - M.dir}
                  y1={y(media)}
                  y2={y(media)}
                  stroke="#0b0b0b"
                  strokeOpacity={0.45}
                  strokeDasharray="6 5"
                />
                <text x={M.esq + 6} y={y(media) - 6} textAnchor="start" fontSize={11} fill="#5c5c58">
                  média {reaisCurto(media)}
                </text>
              </g>
            )}

            {dias.map((d, i) => (
              <g key={d.data} onMouseEnter={() => setAtivo(i)} onMouseLeave={() => setAtivo(null)}>
                <rect
                  x={x(i) - Math.max(passo, 12) / 2}
                  y={M.topo}
                  width={Math.max(passo, 12)}
                  height={alt}
                  fill="transparent"
                />
                <circle
                  cx={x(i)}
                  cy={y(d.valor)}
                  r={ativo === i ? 6 : 4}
                  fill={d.util ? "#1f4fe0" : "#898781"}
                  stroke="#fff"
                  strokeWidth={1.5}
                />
                {destaque.has(i) && d.valor > 0 && (
                  <text x={x(i)} y={y(d.valor) - 12} textAnchor="middle" fontSize={12} fontWeight={700} fill="#0b0b0b">
                    {reaisCurto(d.valor)}
                  </text>
                )}
                {i % cadaRotulo === 0 && (
                  <>
                    <text x={x(i)} y={A - 26} textAnchor="middle" fontSize={10} fill={COR_TEXTO}>
                      {SEMANA[diaSemana(d.data)]}
                    </text>
                    <text x={x(i)} y={A - 12} textAnchor="middle" fontSize={10} fill={COR_TEXTO}>
                      {d.data.slice(8, 10)}/{d.data.slice(5, 7)}
                    </text>
                  </>
                )}
              </g>
            ))}
          </svg>

          {ativo !== null && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 rounded-lg bg-tinta px-3 py-2 text-xs text-white shadow-lg"
              style={{ left: `${(x(ativo) / L) * 100}%`, top: 0 }}
            >
              <p className="font-semibold">
                {SEMANA[diaSemana(dias[ativo].data)]}, {dataBr(dias[ativo].data)}
                {!dias[ativo].util && " (não útil)"}
              </p>
              <p className="tabular-nums">{moeda(dias[ativo].valor)}</p>
              <p className="text-white/65">
                {dias[ativo].contratos} contrato{dias[ativo].contratos === 1 ? "" : "s"}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
