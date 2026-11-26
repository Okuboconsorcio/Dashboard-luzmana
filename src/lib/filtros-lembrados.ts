"use client";

import { useCallback, useState } from "react";

/**
 * Um `useState` que não esquece quando a pessoa sai da tela e volta.
 *
 * O problema: alguém filtra a gestão de clientes por supervisora e ciclo,
 * abre a ficha de um cliente, volta — e a tela está zerada. Refazer o filtro
 * a cada cliente conferido é o tipo de atrito que faz a pessoa parar de
 * filtrar e passar a rolar a lista inteira.
 *
 * ─── Por que memória do módulo, e não a URL ──────────────────────────────
 *
 * Filtro na URL parece mais certo — seria compartilhável. Mas nestas telas o
 * filtro é aplicado sobre uma lista que já veio inteira do banco, e mudar a
 * URL faz o Next buscar a página no servidor de novo. Cada letra digitada na
 * busca viraria uma consulta ao banco.
 *
 * O painel de campanha usa a URL de propósito, porque lá o filtro roda NO
 * banco sobre 160 mil leads. São casos diferentes.
 *
 * ─── Por que não sessionStorage ──────────────────────────────────────────
 *
 * Ler o armazenamento no primeiro render quebraria a hidratação: o servidor
 * desenha sem filtro e o navegador desenharia com. Ler depois, num efeito,
 * mostraria a lista inteira por um instante antes de filtrar.
 *
 * A memória do módulo não tem esse problema: no servidor ela está sempre
 * vazia, então o primeiro desenho é igual nos dois lados. Ela sobrevive à
 * navegação entre telas — que é o caso do pedido — e se perde ao recarregar
 * a página, que é quando começar do zero é o esperado.
 */

const memoria = new Map<string, unknown>();

/**
 * @param chave  Identifica o filtro. Use `tela.campo` — "auditorias.vendedor" —
 *               para dois filtros de telas diferentes não se misturarem.
 */
export function useFiltroLembrado<T>(
  chave: string,
  inicial: T
): [T, (valor: T) => void] {
  const [valor, setValor] = useState<T>(() =>
    memoria.has(chave) ? (memoria.get(chave) as T) : inicial
  );

  const guardar = useCallback(
    (novo: T) => {
      memoria.set(chave, novo);
      setValor(novo);
    },
    [chave]
  );

  return [valor, guardar];
}

/** Esquece os filtros de uma tela — usado pelo botão "limpar filtros". */
export function esquecerFiltros(prefixo: string): void {
  for (const chave of [...memoria.keys()]) {
    if (chave.startsWith(prefixo)) memoria.delete(chave);
  }
}
