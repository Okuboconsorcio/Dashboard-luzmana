"use server";

import { revalidatePath } from "next/cache";
import { banco } from "@/lib/banco";
import { exigirSessao } from "@/lib/sessao";

/** Aportes lançados à mão na conta da Meta — só o master lança e apaga. */
export type Resultado = { ok: boolean; mensagem: string };

function valorDe(texto: string): number {
  const limpo = texto.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  return Math.round(Number(limpo) * 100) / 100;
}

export async function lancarAporte(dados: { data: string; valor: string; observacao: string }): Promise<Resultado> {
  const s = await exigirSessao();
  if (s.tipo !== "master") return { ok: false, mensagem: "Só o master lança aportes." };
  const valor = valorDe(dados.valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dados.data) || !(valor > 0) || valor > 10_000_000) {
    return { ok: false, mensagem: "Informe a data e o valor do aporte." };
  }
  const { error } = await banco()
    .from("meta_aportes")
    .insert({
      data: dados.data,
      valor,
      observacao: dados.observacao.trim().slice(0, 200) || null,
      origem: "MANUAL",
      criado_por: s.id,
    });
  if (error) return { ok: false, mensagem: `Não consegui lançar: ${error.message}` };
  revalidatePath("/leads/custos");
  return { ok: true, mensagem: "Aporte lançado." };
}

export async function apagarAporte(id: string): Promise<Resultado> {
  const s = await exigirSessao();
  if (s.tipo !== "master") return { ok: false, mensagem: "Só o master apaga aportes." };
  // Só os lançados à mão: os lidos da Meta voltariam na próxima leitura.
  const { data, error } = await banco()
    .from("meta_aportes")
    .delete()
    .eq("id", id)
    .eq("origem", "MANUAL")
    .select("id");
  if (error) return { ok: false, mensagem: `Não consegui apagar: ${error.message}` };
  if (!data?.length) return { ok: false, mensagem: "Aporte não encontrado (os lidos da Meta não podem ser apagados)." };
  revalidatePath("/leads/custos");
  return { ok: true, mensagem: "Aporte apagado." };
}
