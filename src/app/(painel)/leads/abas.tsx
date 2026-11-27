"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ABAS = [
  { href: "/leads", rotulo: "Dashboard" },
  { href: "/leads/custos", rotulo: "Custos e resultados" },
];

export default function Abas() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto border-b border-linha">
      {ABAS.map((a) => {
        const ativa = a.href === "/leads" ? pathname === "/leads" : pathname.startsWith(a.href);
        return (
          <Link
            key={a.href}
            href={a.href}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm transition-colors ${
              ativa ? "border-azul font-semibold text-tinta" : "border-transparent text-cinza hover:text-tinta"
            }`}
          >
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
