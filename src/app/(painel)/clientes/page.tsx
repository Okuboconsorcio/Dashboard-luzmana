import { exigirSessao } from "@/lib/sessao";
import { lerVendas } from "@/lib/planilha";
import { cicloAtual, hojeIso, listarCiclos } from "@/lib/ciclos";
import { carregarEstrutura, equipesVisiveis, linhasDeMeta, valeNoCiclo, vendasDoEscopo } from "@/lib/equipes";
import { chaveNome } from "@/lib/texto";
import Cabecalho from "@/components/cabecalho";
import ErroPlanilha from "@/components/erro-planilha";
import PainelMeta from "@/components/painel-meta";
import ClientesClient, { type Cliente } from "./clientes-client";

export const metadata = { title: "Meus clientes" };

export default async function ClientesPage() {
  const s = await exigirSessao();
  const est = await carregarEstrutura();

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

  const escopo = vendasDoEscopo(base.vendas, s, est);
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

  // A supervisora vê o andamento da meta da equipe no topo, como no Polaris.
  const ciclo = cicloAtual();
  const visiveis = equipesVisiveis(est, s);
  const minha = s.gestor ? null : visiveis[0];

  // Meta de cada vendedor no ciclo atual (tabela "Minha equipe"), só das equipes visíveis,
  // indexada por todos os nomes dele na planilha.
  const idsVisiveis = new Set(visiveis.map((e) => e.id));
  const metas: Record<string, number> = {};
  for (const a of est.alocacoes) {
    if (!idsVisiveis.has(a.equipe_id) || !valeNoCiclo(a, ciclo.chave)) continue;
    const v = est.vendedores.find((x) => x.id === a.vendedor_id);
    if (!v) continue;
    for (const n of [v.nome, ...v.nomes_planilha]) metas[chaveNome(n)] = a.meta;
  }
  const doCiclo = base.vendas.filter((v) => v.data >= ciclo.inicio && v.data <= ciclo.fim);

  return (
    <div className="flex flex-col gap-6">
      {minha && (
        <PainelMeta
          titulo="Meta da equipe"
          linhas={linhasDeMeta(est, minha.id, ciclo.chave, doCiclo)}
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
