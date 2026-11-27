"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type ItemMenu = { href: string; rotulo: string; icone: keyof typeof ICONES; contador?: number };

const ICONES = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  equipes:
    "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6m13 9v-1a4 4 0 0 0-3-3.87M16 4.13a3 3 0 0 1 0 5.74",
  dashboard: "M4 20V10m6 10V4m6 16v-7m6 7H2",
  clientes: "M4 6h16M4 12h16M4 18h10",
  chamados: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12zM8 11h8M8 14.5h5",
  leads: "M3 4h18l-7 8.5V19l-4 2v-8.5z",
  relatorios: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zm0 0v6h6M8 13h8M8 17h5",
  usuarios:
    "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m-7 9a7 7 0 0 1 14 0M19 8v6m3-3h-6",
} as const;

function Icone({ nome }: { nome: keyof typeof ICONES }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={ICONES[nome]} />
    </svg>
  );
}

function ativo(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Menu lateral (tela grande). */
export function MenuLateral({ itens }: { itens: ItemMenu[] }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {itens.map((i) => {
        const a = ativo(pathname, i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
              a
                ? "bg-azul font-semibold text-white"
                : "text-white/65 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Icone nome={i.icone} />
            <span className="flex-1">{i.rotulo}</span>
            {!!i.contador && (
              <span className={`rounded-full px-1.5 text-[0.65rem] font-bold ${a ? "bg-white text-azul" : "bg-azul text-white"}`}>
                {i.contador}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** Menu em faixa (celular). */
export function MenuFaixa({ itens }: { itens: ItemMenu[] }) {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1">
      {itens.map((i) => {
        const a = ativo(pathname, i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs ${
              a ? "bg-azul font-semibold text-white" : "bg-white/[0.08] text-white/75"
            }`}
          >
            <Icone nome={i.icone} />
            {i.rotulo}
            {!!i.contador && <span className="rounded-full bg-white px-1.5 text-[0.6rem] font-bold text-azul">{i.contador}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
