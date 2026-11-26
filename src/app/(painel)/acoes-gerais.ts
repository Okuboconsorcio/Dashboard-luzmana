"use server";

import { revalidatePath } from "next/cache";
import { lerVendas } from "@/lib/planilha";
import { exigirSessao } from "@/lib/sessao";

/** Lê a planilha de vendas de novo, sem esperar os minutos de memória. */
export async function atualizarPlanilha(): Promise<void> {
  await exigirSessao();
  await lerVendas(true);
  revalidatePath("/", "layout");
}
