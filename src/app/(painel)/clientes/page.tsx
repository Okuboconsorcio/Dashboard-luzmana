import { exigirSessao } from "@/lib/sessao";
import { lerVendas } from "@/lib/planilha";
import { cicloAtual, hojeIso, listarCiclos } from "@/lib/ciclos";
import { carregarEquipes, equipesVisiveis, linhasDeMeta, vendasDoEscopo } from "@/lib/equipes";
import { chaveNome } from "@/lib/texto";
import Cabecalho from "@/components/cabecalho";
import ErroPlanilha from "@/components/erro-planilha";
import PainelMeta from "@/components/painel-meta";
import ClientesClient, { type Cliente } from "./clientes-client";

export const metadata = { title: "Meus clientes" };

export default async function ClientesPage() {
  const s = await exigirSessao();
  const equipes = await carregarEquipes();

  let base;
  try {
    base = await lerVendas();
  } catch (e) {
    return (
      <div className="flex flex-col gap-6">
        <Cabecalho bloco="Vendas" titulo="Meus clientes" />
        <ErroPlanilha mensagem={(e as Error).message} />
      </div>
    );
  }

  const escopo = vendasDoEscopo(base.vendas, s, equipes);
  const clientes: Cliente[] = escopo
    .map((v) => ({
      linha: v.linha,
      data: v.data,
      cliente: v.cliente,
      contrato: v.contrato,
      credito: v.credito,
      supervisao: v.supervisao,
      operador: v.operador,
      status: v.status,
      comissao: v.comissao,
      fase: v.fase,
      documento: v.documento,
      assinatura: v.assinatura,
      auditoria: v.auditoria,
    }))
    .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.linha - a.linha));

  // Meta de cada vendedor (para a tabela "Minha equipe"): a cadastrada em Equipes.
  const metas: Record<string, number> = {};
  // Só das equipes que a pessoa enxerga.
  for (const e of equipesVisiveis(equipes, s)) for (const v of e.vendedores) metas[chaveNome(v.nome)] = v.meta;

  // A supervisora vê o andamento da meta da equipe no topo, como no Polaris.
  const ciclo = cicloAtual();
  const minha = s.gestor ? null : equipesVisiveis(equipes, s)[0];
  const doCiclo = base.vendas.filter((v) => v.data >= ciclo.inicio && v.data <= ciclo.fim);

  return (
    <div className="flex flex-col gap-6">
      {minha && (
        <PainelMeta
          titulo="Meta da equipe"
          linhas={linhasDeMeta(minha, doCiclo)}
          ciclo={ciclo}
          hoje={hojeIso()}
          mostrarEquipe={false}
        />
      )}
      <ClientesClient
        clientes={clientes}
        metas={metas}
        ciclos={listarCiclos(24)}
        cicloPadrao={ciclo.chave}
        lidaEm={base.lidaEm}
        titulo={s.gestor ? "Clientes da equipe" : "Clientes da minha equipe"}
      />
    </div>
  );
}
