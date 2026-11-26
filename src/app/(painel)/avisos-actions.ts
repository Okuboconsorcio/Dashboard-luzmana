"use server";

import { revalidatePath } from "next/cache";
import { banco } from "@/lib/banco";
import { exigirGestor } from "@/lib/sessao";

export type EstadoAviso = { erro?: string; ok?: boolean };

export async function criarAviso(_e: EstadoAviso, form: FormData): Promise<EstadoAviso> {
  const s = await exigirGestor();
  const titulo = String(form.get("titulo") ?? "").trim();
  const texto = String(form.get("texto") ?? "").trim();
  const fixado = form.get("fixado") === "on";

  if (!titulo) return { erro: "Escreva o título do aviso." };
  if (titulo.length > 140) return { erro: "Título muito longo (máximo 140 caracteres)." };
  if (texto.length > 4000) return { erro: "Texto muito longo (máximo 4.000 caracteres)." };

  const { error } = await banco()
    .from("avisos")
    .insert({ titulo, texto, fixado, autor_id: s.id, autor_nome: s.nome });
  if (error) return { erro: "Não foi possível publicar o aviso." };

  revalidatePath("/");
  return { ok: true };
}

export async function apagarAviso(id: string): Promise<void> {
  await exigirGestor();
  await banco().from("avisos").delete().eq("id", id);
  revalidatePath("/");
}

export async function fixarAviso(id: string, fixado: boolean): Promise<void> {
  await exigirGestor();
  await banco().from("avisos").update({ fixado }).eq("id", id);
  revalidatePath("/");
}
