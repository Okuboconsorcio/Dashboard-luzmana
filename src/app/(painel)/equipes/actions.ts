"use server";

import { revalidatePath } from "next/cache";
import { banco } from "@/lib/banco";
import { exigirGestor } from "@/lib/sessao";
import { VALOR_DA_COTA } from "@/lib/formato";
import { limpar } from "@/lib/texto";

export type Estado = { erro?: string; ok?: boolean };

function cotasParaReais(texto: string): number | null {
  const n = Number(String(texto).replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 1000) return null;
  return Math.round(n * VALOR_DA_COTA * 100) / 100;
}

export async function adicionarVendedor(_e: Estado, form: FormData): Promise<Estado> {
  await exigirGestor();
  const nome = limpar(String(form.get("nome") ?? "")).toUpperCase();
  const supervisora_id = String(form.get("supervisora_id") ?? "");
  const meta = cotasParaReais(String(form.get("cotas") ?? "13"));

  if (!nome) return { erro: "Escreva o nome do vendedor como está na planilha." };
  if (meta === null) return { erro: "Meta inválida. Use o número de cotas, ex.: 13." };

  const { error } = await banco().from("vendedores").insert({ nome, supervisora_id, meta });
  if (error) {
    if (error.code === "23505") return { erro: `${nome} já está em uma equipe.` };
    return { erro: "Não foi possível adicionar o vendedor." };
  }
  revalidatePath("/equipes");
  revalidatePath("/");
  return { ok: true };
}

export async function alterarMeta(id: string, cotas: string): Promise<Estado> {
  await exigirGestor();
  const meta = cotasParaReais(cotas);
  if (meta === null) return { erro: "Meta inválida." };
  const { error } = await banco()
    .from("vendedores")
    .update({ meta, atualizado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) return { erro: "Não foi possível salvar a meta." };
  revalidatePath("/equipes");
  revalidatePath("/");
  return { ok: true };
}

export async function moverVendedor(id: string, supervisora_id: string): Promise<Estado> {
  await exigirGestor();
  const { error } = await banco()
    .from("vendedores")
    .update({ supervisora_id, atualizado_em: new Date().toISOString() })
    .eq("id", id);
  if (error) return { erro: "Não foi possível trocar de equipe." };
  revalidatePath("/equipes");
  revalidatePath("/");
  return { ok: true };
}

export async function removerVendedor(id: string): Promise<void> {
  await exigirGestor();
  await banco().from("vendedores").delete().eq("id", id);
  revalidatePath("/equipes");
  revalidatePath("/");
}
