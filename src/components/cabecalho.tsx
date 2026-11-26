import BotaoAtualizar from "./botao-atualizar";

/** Título de cada tela: bloco em azul, título grande e um resumo embaixo. */
export default function Cabecalho({
  bloco,
  titulo,
  resumo,
  lidaEm,
  acoes,
}: {
  bloco: string;
  titulo: string;
  resumo?: React.ReactNode;
  /** Quando a planilha foi lida (mostra o botão de atualizar). */
  lidaEm?: number;
  acoes?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="olho">{bloco}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[1.7rem]">{titulo}</h1>
        {resumo && <p className="mt-1 text-sm text-cinza">{resumo}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {acoes}
        {lidaEm !== undefined && <BotaoAtualizar lidaEm={lidaEm} />}
      </div>
    </header>
  );
}
