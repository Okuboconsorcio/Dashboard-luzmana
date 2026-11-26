"use server";

import { revalidatePath } from "next/cache";
import { banco } from "@/lib/banco";
import { exigirGestor, type Sessao } from "@/lib/sessao";
import { cicloAnterior, cicloAtual, nomeDoCiclo } from "@/lib/ciclos";
import { VALOR_DA_COTA, cotas as fmtCotas } from "@/lib/formato";
import { chaveNome, limpar } from "@/lib/texto";
import type { Alocacao } from "@/lib/tipos";

/**
 * Mexer em equipe nunca reescreve o passado:
 *  - toda mudança vale "a partir do ciclo X", e X não pode ser anterior ao ciclo atual;
 *  - a alocação que vinha valendo é FECHADA no ciclo anterior a X e outra é aberta em X;
 *  - cada mudança vira uma linha em historico_equipes.
 */

export type Estado = { erro?: string; ok?: boolean };

const CHAVE_CICLO = /^\d{4}-(0[1-9]|1[0-2])$/;

function cotasParaReais(texto: string): number | null {
  const n = Number(String(texto).trim().replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 1000) return null;
  return Math.round(n * VALOR_DA_COTA * 100) / 100;
}

function validarCiclo(ciclo: string): string | null {
  if (!CHAVE_CICLO.test(ciclo)) return "Ciclo inválido.";
  if (ciclo < cicloAtual().chave) return "Ciclos passados não podem ser alterados — o histórico fica como foi.";
  return null;
}

/** "LARISA SANTOS, Larissa Santos" → ["LARISA SANTOS", "LARISSA SANTOS"] (sem repetir). */
function lerNomes(texto: string, nomePrincipal: string): string[] {
  const todos = [nomePrincipal, ...texto.split(/[,;\n]/)]
    .map((n) => limpar(n).toUpperCase())
    .filter(Boolean);
  const vistos = new Set<string>();
  return todos.filter((n) => {
    const k = chaveNome(n);
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

async function registrar(
  s: Sessao,
  evento: { acao: string; vendedor_nome?: string; equipe_nome?: string; ciclo?: string; detalhe?: string }
) {
  await banco().from("historico_equipes").insert({ ...evento, autor_id: s.id, autor_nome: s.nome });
}

async function nomeEquipe(id: string): Promise<string> {
  const { data } = await banco().from("equipes").select("nome").eq("id", id).maybeSingle();
  return data?.nome ?? "—";
}

async function lerAlocacao(id: string): Promise<(Alocacao & { vendedor_nome: string }) | null> {
  const { data } = await banco()
    .from("alocacoes")
    .select("id, vendedor_id, equipe_id, meta, ciclo_inicio, ciclo_fim, vendedores(nome)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const vend = data.vendedores as unknown as { nome: string } | null;
  return { ...data, meta: Number(data.meta), vendedor_nome: vend?.nome ?? "—" } as Alocacao & {
    vendedor_nome: string;
  };
}

/** Outro vendedor já usa algum destes nomes da planilha? */
async function nomesEmUso(nomes: string[], foraDe?: string): Promise<string | null> {
  const { data } = await banco().from("vendedores").select("id, nome, nomes_planilha");
  const chaves = new Set(nomes.map(chaveNome));
  for (const v of data ?? []) {
    if (v.id === foraDe) continue;
    const dele = [v.nome, ...(v.nomes_planilha ?? [])];
    const repetido = dele.find((n: string) => chaves.has(chaveNome(n)));
    if (repetido) return `"${repetido}" já é de ${v.nome}.`;
  }
  return null;
}

function atualizar() {
  revalidatePath("/equipes");
  revalidatePath("/");
  revalidatePath("/clientes");
  revalidatePath("/dashboard");
}

/* ─── Adicionar vendedor a uma equipe ────────────────────────────────── */

export async function adicionarVendedor(_e: Estado, form: FormData): Promise<Estado> {
  const s = await exigirGestor();
  const nome = limpar(String(form.get("nome") ?? ""));
  const equipeId = String(form.get("equipe_id") ?? "");
  const ciclo = String(form.get("ciclo") ?? "");
  const meta = cotasParaReais(String(form.get("cotas") ?? "13"));

  const erroCiclo = validarCiclo(ciclo);
  if (erroCiclo) return { erro: erroCiclo };
  if (!nome) return { erro: "Escreva o nome do vendedor." };
  if (meta === null) return { erro: "Meta inválida. Use o número de cotas, ex.: 13." };

  // Vendedor já cadastrado (mesmo nome) ou novo.
  const { data: todos } = await banco().from("vendedores").select("id, nome, nomes_planilha");
  let vendedor = (todos ?? []).find(
    (v) => chaveNome(v.nome) === chaveNome(nome) || (v.nomes_planilha ?? []).some((n: string) => chaveNome(n) === chaveNome(nome))
  );

  if (vendedor) {
    const { data: ativas } = await banco()
      .from("alocacoes")
      .select("id, equipe_id, ciclo_inicio, ciclo_fim")
      .eq("vendedor_id", vendedor.id)
      .or(`ciclo_fim.is.null,ciclo_fim.gte.${ciclo}`);
    if (ativas && ativas.length > 0) {
      return {
        erro: `${vendedor.nome} já está na equipe ${await nomeEquipe(ativas[0].equipe_id)} nesse ciclo. Use "Trocar de equipe" na linha dele.`,
      };
    }
  } else {
    const nomes = lerNomes(String(form.get("nomes_planilha") ?? ""), nome);
    const conflito = await nomesEmUso(nomes);
    if (conflito) return { erro: conflito };
    const { data, error } = await banco()
      .from("vendedores")
      .insert({ nome, nomes_planilha: nomes })
      .select("id, nome, nomes_planilha")
      .single();
    if (error || !data) return { erro: "Não foi possível cadastrar o vendedor." };
    vendedor = data;
  }

  const { error } = await banco()
    .from("alocacoes")
    .insert({ vendedor_id: vendedor!.id, equipe_id: equipeId, meta, ciclo_inicio: ciclo });
  if (error) return { erro: "Não foi possível colocar o vendedor na equipe." };

  await registrar(s, {
    acao: "entrada",
    vendedor_nome: vendedor!.nome,
    equipe_nome: await nomeEquipe(equipeId),
    ciclo,
    detalhe: `Meta ${fmtCotas(meta / VALOR_DA_COTA)} cotas`,
  });
  atualizar();
  return { ok: true };
}

/* ─── Mudar a meta a partir de um ciclo ──────────────────────────────── */

export async function alterarMeta(alocacaoId: string, cotasTexto: string, ciclo: string): Promise<Estado> {
  const s = await exigirGestor();
  const erroCiclo = validarCiclo(ciclo);
  if (erroCiclo) return { erro: erroCiclo };
  const meta = cotasParaReais(cotasTexto);
  if (meta === null) return { erro: "Meta inválida." };

  const a = await lerAlocacao(alocacaoId);
  if (!a || a.ciclo_inicio > ciclo || (a.ciclo_fim && a.ciclo_fim < ciclo))
    return { erro: "Esse vendedor não está nesta equipe nesse ciclo." };
  if (a.meta === meta) return { ok: true };

  const erro = await dividir(a, ciclo, { meta });
  if (erro) return { erro };

  await registrar(s, {
    acao: "meta",
    vendedor_nome: a.vendedor_nome,
    equipe_nome: await nomeEquipe(a.equipe_id),
    ciclo,
    detalhe: `${fmtCotas(a.meta / VALOR_DA_COTA)} → ${fmtCotas(meta / VALOR_DA_COTA)} cotas`,
  });
  atualizar();
  return { ok: true };
}

/* ─── Trocar de equipe a partir de um ciclo ──────────────────────────── */

export async function trocarEquipe(alocacaoId: string, equipeNova: string, ciclo: string): Promise<Estado> {
  const s = await exigirGestor();
  const erroCiclo = validarCiclo(ciclo);
  if (erroCiclo) return { erro: erroCiclo };

  const a = await lerAlocacao(alocacaoId);
  if (!a || a.ciclo_inicio > ciclo || (a.ciclo_fim && a.ciclo_fim < ciclo))
    return { erro: "Esse vendedor não está nesta equipe nesse ciclo." };
  if (a.equipe_id === equipeNova) return { ok: true };

  const erro = await dividir(a, ciclo, { equipe_id: equipeNova });
  if (erro) return { erro };

  await registrar(s, {
    acao: "troca_equipe",
    vendedor_nome: a.vendedor_nome,
    equipe_nome: await nomeEquipe(equipeNova),
    ciclo,
    detalhe: `Saiu da equipe ${await nomeEquipe(a.equipe_id)}`,
  });
  atualizar();
  return { ok: true };
}

/* ─── Tirar da equipe a partir de um ciclo ───────────────────────────── */

export async function removerVendedor(alocacaoId: string, ciclo: string): Promise<Estado> {
  const s = await exigirGestor();
  const erroCiclo = validarCiclo(ciclo);
  if (erroCiclo) return { erro: erroCiclo };

  const a = await lerAlocacao(alocacaoId);
  if (!a || a.ciclo_inicio > ciclo || (a.ciclo_fim && a.ciclo_fim < ciclo))
    return { erro: "Esse vendedor não está nesta equipe nesse ciclo." };

  // Começou neste mesmo ciclo: a alocação nunca valeu em ciclo fechado; some.
  const { error } =
    a.ciclo_inicio === ciclo
      ? await banco().from("alocacoes").delete().eq("id", a.id)
      : await banco().from("alocacoes").update({ ciclo_fim: cicloAnterior(ciclo) }).eq("id", a.id);
  if (error) return { erro: "Não foi possível tirar da equipe." };

  // Mudanças já agendadas para depois deste ciclo também deixam de valer.
  await banco().from("alocacoes").delete().eq("vendedor_id", a.vendedor_id).gt("ciclo_inicio", ciclo);

  await registrar(s, {
    acao: "saida",
    vendedor_nome: a.vendedor_nome,
    equipe_nome: await nomeEquipe(a.equipe_id),
    ciclo,
    detalhe: `Fora da equipe a partir de ${nomeDoCiclo(ciclo)}`,
  });
  atualizar();
  return { ok: true };
}

/* ─── Nomes com que o vendedor aparece na planilha ───────────────────── */

export async function alterarNomes(vendedorId: string, texto: string): Promise<Estado> {
  const s = await exigirGestor();
  const { data: v } = await banco().from("vendedores").select("nome, nomes_planilha").eq("id", vendedorId).maybeSingle();
  if (!v) return { erro: "Vendedor não encontrado." };

  const nomes = lerNomes(texto, "");
  if (nomes.length === 0) return { erro: "Informe pelo menos um nome como está na planilha." };
  const conflito = await nomesEmUso(nomes, vendedorId);
  if (conflito) return { erro: conflito };

  const { error } = await banco()
    .from("vendedores")
    .update({ nomes_planilha: nomes, atualizado_em: new Date().toISOString() })
    .eq("id", vendedorId);
  if (error) return { erro: "Não foi possível salvar." };

  await registrar(s, {
    acao: "nomes",
    vendedor_nome: v.nome,
    detalhe: `Nomes na planilha: ${nomes.join(", ")} (antes: ${(v.nomes_planilha ?? []).join(", ") || "—"})`,
  });
  atualizar();
  return { ok: true };
}

/* ─── Nova equipe ────────────────────────────────────────────────────── */

export async function criarEquipe(_e: Estado, form: FormData): Promise<Estado> {
  const s = await exigirGestor();
  const nome = limpar(String(form.get("nome") ?? ""));
  const nome_planilha = limpar(String(form.get("nome_planilha") ?? "")).toUpperCase();
  if (!nome || !nome_planilha) return { erro: "Preencha o nome e como a supervisora aparece na planilha." };

  const { error } = await banco().from("equipes").insert({ nome, nome_planilha });
  if (error) {
    if (error.code === "23505") return { erro: "Já existe uma equipe com esse nome na planilha." };
    return { erro: "Não foi possível criar a equipe." };
  }
  await registrar(s, { acao: "equipe", equipe_nome: nome, detalhe: `Equipe criada (SUPERVISÃO = ${nome_planilha})` });
  atualizar();
  return { ok: true };
}

/* ─── Peça comum: fecha a alocação antes do ciclo e abre outra nele ──── */

async function dividir(
  a: Alocacao,
  ciclo: string,
  mudanca: { meta?: number; equipe_id?: string }
): Promise<string | null> {
  if (a.ciclo_inicio === ciclo) {
    const { error } = await banco().from("alocacoes").update(mudanca).eq("id", a.id);
    return error ? "Não foi possível salvar." : null;
  }
  const { error: e1 } = await banco()
    .from("alocacoes")
    .update({ ciclo_fim: cicloAnterior(ciclo) })
    .eq("id", a.id);
  if (e1) return "Não foi possível salvar.";

  const { error: e2 } = await banco().from("alocacoes").insert({
    vendedor_id: a.vendedor_id,
    equipe_id: mudanca.equipe_id ?? a.equipe_id,
    meta: mudanca.meta ?? a.meta,
    ciclo_inicio: ciclo,
    ciclo_fim: a.ciclo_fim,
  });
  if (e2) {
    // Desfaz o fechamento para não deixar o vendedor sem equipe.
    await banco().from("alocacoes").update({ ciclo_fim: a.ciclo_fim }).eq("id", a.id);
    return "Não foi possível salvar.";
  }
  return null;
}
