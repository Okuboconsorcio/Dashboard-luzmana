import { exigirGestor } from "@/lib/sessao";
import Abas from "./abas";

/** Leads da captação própria: só master e diretoria (pedido do Nicolas, 27/11/2026). */
export default async function LeadsLayout({ children }: { children: React.ReactNode }) {
  await exigirGestor();
  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="olho">Leads</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]">Captação própria</h1>
        <p className="mt-1 text-sm text-cinza">
          Leads das páginas de anúncio da Luzmana (simular.luzmana.com.br). Leads e custos da agência não entram.
        </p>
      </header>
      <Abas />
      {children}
    </div>
  );
}
