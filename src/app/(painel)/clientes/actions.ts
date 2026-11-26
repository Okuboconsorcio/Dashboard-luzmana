"use server";

import { exigirSessao } from "@/lib/sessao";
import { lerVendas, linhaCompleta } from "@/lib/planilha";
import { carregarEstrutura, vendasDoEscopo } from "@/lib/equipes";

export type Ficha = { campos: { rotulo: string; valor: string }[] } | { erro: string };

/**
 * A ficha completa do cliente (todas as colunas da linha na planilha).
 * Confere de novo se a venda está no escopo de quem pediu: a supervisora só
 * abre clientes da própria equipe.
 */
export async function abrirFicha(linha: number, contrato: string): Promise<Ficha> {
  const s = await exigirSessao();
  const base = await lerVendas();
  const venda = base.vendas.find((v) => v.linha === linha);
  if (!venda || venda.contrato !== contrato) {
    return { erro: "A planilha mudou desde que a tela abriu. Clique em atualizar e tente de novo." };
  }
  if (!s.gestor) {
    const permitidas = vendasDoEscopo([venda], s, await carregarEstrutura());
    if (permitidas.length === 0) return { erro: "Este cliente não é da sua equipe." };
  }
  const completa = await linhaCompleta(linha);
  if (!completa) return { erro: "Linha não encontrada na planilha." };

  return {
    campos: completa.cabecalhos
      .map((rotulo, i) => ({ rotulo, valor: (completa.valores[i] ?? "").trim() }))
      .filter((c) => c.rotulo),
  };
}
