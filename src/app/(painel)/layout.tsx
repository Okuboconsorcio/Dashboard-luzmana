import { exigirSessao } from "@/lib/sessao";
import { nomeDoTipo } from "@/lib/tipos";
import { Logo } from "@/components/logo";
import { MenuFaixa, MenuLateral, type ItemMenu } from "@/components/menu";
import { contarMinhaVez } from "@/lib/chamados-servidor";
import { sair } from "../login/actions";

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const s = await exigirSessao();
  const chamadosMinhaVez = await contarMinhaVez(s).catch(() => 0);

  const itens: ItemMenu[] = [
    { href: "/", rotulo: "Início", icone: "inicio" },
    { href: "/equipes", rotulo: "Equipes", icone: "equipes" },
    { href: "/dashboard", rotulo: "Dashboard de vendas", icone: "dashboard" },
    { href: "/clientes", rotulo: "Meus clientes", icone: "clientes" },
    { href: "/chamados", rotulo: "Chamados", icone: "chamados", contador: chamadosMinhaVez },
    ...(s.gestor
      ? ([
          { href: "/leads", rotulo: "Leads", icone: "leads" },
          { href: "/relatorios", rotulo: "Relatórios", icone: "relatorios" },
          { href: "/usuarios", rotulo: "Usuários", icone: "usuarios" },
        ] as ItemMenu[])
      : []),
  ];

  const iniciais = s.nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const Usuario = (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
        {iniciais}
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium text-white">{s.nome}</p>
        <p className="text-xs text-white/50">{nomeDoTipo(s.tipo)}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Menu lateral */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-tinta px-4 py-6 lg:flex">
        <div className="flex items-center gap-2.5 px-2">
          <Logo size={34} className="text-white" />
          <div className="leading-tight">
            <p className="text-base font-semibold tracking-tight text-white">Luzmana</p>
            <p className="text-[0.65rem] uppercase tracking-[0.18em] text-azul-claro">
              Painel interno
            </p>
          </div>
        </div>

        <div className="mt-8 flex-1">
          <MenuLateral itens={itens} />
        </div>

        <div className="border-t border-white/10 pt-4">
          {Usuario}
          <form action={sair} className="mt-3">
            <button className="w-full rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/70 transition-colors hover:border-white/40 hover:text-white">
              Sair
            </button>
          </form>
        </div>
      </aside>

      {/* Topo no celular */}
      <header className="sticky top-0 z-30 bg-tinta px-4 pb-3 pt-3 lg:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Logo size={28} className="text-white" />
            <span className="font-semibold text-white">Luzmana</span>
          </div>
          <form action={sair}>
            <button className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/75">
              Sair
            </button>
          </form>
        </div>
        <div className="mt-3">
          <MenuFaixa itens={itens} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {children}
      </main>
    </div>
  );
}
