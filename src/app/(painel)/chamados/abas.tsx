"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ABAS = [
  { href: "/chamados", rotulo: "Página inicial" },
  { href: "/chamados/abrir", rotulo: "Abrir chamado" },
  { href: "/chamados/caixa", rotulo: "Caixa de entrada" },
  { href: "/chamados/finalizados", rotulo: "Finalizados" },
];

export default function Abas({ minhaVez }: { minhaVez: number }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-linha">
      {ABAS.map((a) => {
        const ativa = a.href === "/chamados" ? pathname === "/chamados" : pathname.startsWith(a.href);
        return (
          <Link
            key={a.href}
            href={a.href}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors ${
              ativa ? "border-azul font-semibold text-tinta" : "border-transparent text-cinza hover:text-tinta"
            }`}
          >
            {a.rotulo}
            {a.href === "/chamados/caixa" && minhaVez > 0 && (
              <span className="rounded-full bg-azul px-1.5 text-[0.65rem] font-bold text-white">{minhaVez}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
