/** Quando a planilha não pôde ser lida, a tela explica em vez de quebrar. */
export default function ErroPlanilha({ mensagem }: { mensagem: string }) {
  return (
    <div className="painel border-amber-200 bg-amber-50 p-5">
      <p className="font-semibold text-amber-900">Não consegui ler a planilha de vendas.</p>
      <p className="mt-1 text-sm text-amber-900/80">{mensagem}</p>
    </div>
  );
}
