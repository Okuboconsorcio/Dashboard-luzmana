import { exigirGestor } from "@/lib/sessao";
import { lerVendas } from "@/lib/planilha";
import { cicloAtual, hojeIso, listarCiclos } from "@/lib/ciclos";
import Cabecalho from "@/components/cabecalho";
import ErroPlanilha from "@/components/erro-planilha";
import RelatorioClient, { type LinhaPrevia } from "./relatorio-client";

export const metadata = { title: "Relatórios" };

export default async function RelatoriosPage() {
  await exigirGestor();

  let base;
  try {
    base = await lerVendas();
  } catch (e) {
    return (
      <div className="flex flex-col gap-6">
        <Cabecalho bloco="Relatórios" titulo="Fechamento de vendas" />
        <ErroPlanilha mensagem={(e as Error).message} />
      </div>
    );
  }

  // Só as vendas ATIVAS entram no fechamento (regra do relatório atual).
  const linhas: LinhaPrevia[] = base.vendas
    .filter((v) => v.status === "ATIVO")
    .map((v) => ({
      data: v.data,
      supervisao: v.supervisao,
      operador: v.operador,
      produto: v.produto,
      cliente: v.cliente,
      contrato: v.contrato,
      credito: v.credito,
      comissao: v.comissao,
    }));

  const ciclo = cicloAtual();

  return (
    <RelatorioClient
      linhas={linhas}
      ciclos={listarCiclos(14)}
      periodoPadrao={{ de: ciclo.inicio, ate: ciclo.fim }}
      hoje={hojeIso()}
      lidaEm={base.lidaEm}
    />
  );
}
