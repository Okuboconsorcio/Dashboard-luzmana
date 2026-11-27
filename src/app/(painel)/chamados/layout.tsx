import { exigirSessao } from "@/lib/sessao";
import { contarMinhaVez } from "@/lib/chamados-servidor";
import Abas from "./abas";

export default async function ChamadosLayout({ children }: { children: React.ReactNode }) {
  const s = await exigirSessao();
  const minhaVez = await contarMinhaVez(s);

  return (
    <div className="flex flex-col gap-5">
      <header>
        <p className="olho">Chamados</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]">Chamados</h1>
        <p className="mt-1 text-sm text-cinza">
          {s.tipo === "master"
            ? "Você é o ADM dos chamados: recebe os pedidos, responde e define status e prioridade."
            : "Abra um chamado a partir de uma venda e acompanhe a conversa com o ADM."}
        </p>
      </header>
      <Abas minhaVez={minhaVez} />
      {children}
    </div>
  );
}
