import { redirect } from "next/navigation";
import { lerSessao } from "@/lib/sessao";
import { Logo } from "@/components/logo";
import FormLogin from "./form-login";

export const metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await lerSessao()) redirect("/");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* Lado da marca */}
      <section className="relative hidden overflow-hidden bg-tinta p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <Logo size={44} className="text-white" />
          <span className="text-xl font-semibold tracking-tight">Luzmana</span>
        </div>

        <div>
          <p className="olho !text-azul-claro">Sistema interno</p>
          <h1 className="mt-3 max-w-md text-4xl font-bold leading-tight tracking-tight">
            Vendas, metas e equipes da Luzmana em um só lugar.
          </h1>
          <p className="mt-4 max-w-md text-white/60">
            Acesso exclusivo da equipe. Se você não tem login, fale com a diretoria.
          </p>
        </div>

        <p className="text-xs text-white/40">© Luzmana</p>

        {/* O símbolo grande, apagado, ao fundo */}
        <Logo
          size={520}
          className="pointer-events-none absolute -bottom-40 -right-40 text-white/[0.04]"
        />
      </section>

      {/* Formulário */}
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo size={36} className="text-tinta" />
            <span className="text-lg font-semibold">Luzmana</span>
          </div>
          <p className="olho">Painel Luzmana</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">Entrar</h2>
          <p className="mt-1 text-sm text-cinza">Use o e-mail e a senha do seu acesso.</p>
          <FormLogin />
        </div>
      </section>
    </main>
  );
}
