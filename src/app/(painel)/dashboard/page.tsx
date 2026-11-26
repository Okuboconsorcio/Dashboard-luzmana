import { exigirSessao } from "@/lib/sessao";
import { lerVendas } from "@/lib/planilha";
import { cicloAtual, hojeIso, listarCiclos } from "@/lib/ciclos";
import { carregarEquipes, nomeDaEquipe } from "@/lib/equipes";
import Cabecalho from "@/components/cabecalho";
import ErroPlanilha from "@/components/erro-planilha";
import DashboardClient, { type VendaResumo } from "./dashboard-client";

export const metadata = { title: "Dashboard de vendas" };

export default async function DashboardPage() {
  await exigirSessao();

  let base;
  try {
    base = await lerVendas();
  } catch (e) {
    return (
      <div className="flex flex-col gap-6">
        <Cabecalho bloco="Vendas" titulo="Dashboard de vendas" />
        <ErroPlanilha mensagem={(e as Error).message} />
      </div>
    );
  }

  // Para a tela vão só os campos que o painel usa — sem nome, CPF ou telefone.
  const vendas: VendaResumo[] = base.vendas.map((v) => ({
    data: v.data,
    credito: v.credito,
    supervisao: v.supervisao,
    operador: v.operador,
    auditoria: v.auditoria,
    status: v.status,
  }));

  // Vendedores cadastrados em Equipes: base do "operadores ativos".
  const equipes = (await carregarEquipes()).map((e) => ({
    equipe: nomeDaEquipe(e),
    vendedores: e.vendedores.map((v) => v.nome),
  }));

  return (
    <DashboardClient
      vendas={vendas}
      equipes={equipes}
      ciclos={listarCiclos(24)}
      cicloPadrao={cicloAtual().chave}
      hoje={hojeIso()}
      lidaEm={base.lidaEm}
      semData={base.semData}
    />
  );
}
