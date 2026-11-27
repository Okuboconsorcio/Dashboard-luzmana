"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { banco } from "@/lib/banco";
import { exigirSessao } from "@/lib/sessao";
import { lerVendas } from "@/lib/planilha";
import { carregarEstrutura, vendasDoEscopo } from "@/lib/equipes";
import { moeda } from "@/lib/formato";
import { limpar } from "@/lib/texto";
import {
  LIMITE_ANEXOS_BYTES,
  PRIORIDADES,
  STATUS_FINALIZADOS,
  STATUS_OPCOES,
  TIPOS_SOLICITACAO,
  finalizado,
  podeVer,
  prazoPara,
  type Chamado,
} from "@/lib/chamados";
import { BUCKET_ANEXOS, chamadoPorId, emailsEnvolvidos, quem } from "@/lib/chamados-servidor";
import { enviarEmail, urlDoPainel } from "@/lib/email";

export type VendaEncontrada = {
  linha: number;
  contrato: string;
  cliente: string;
  cpf: string;
  credito: number;
  supervisao: string;
  operador: string;
  data: string;
};

export type Estado = { erro?: string; aviso?: string; ok?: boolean };

const soDigitos = (t: string) => t.replace(/\D/g, "");

/* ─── Buscar a venda (contrato ou CPF), só no escopo de quem busca ────── */

export async function buscarVendas(modo: "CONTRATO" | "CPF", valor: string): Promise<VendaEncontrada[] | { erro: string }> {
  const s = await exigirSessao();
  const alvo = soDigitos(valor);
  if (alvo.length < 3) return { erro: "Digite o contrato ou o CPF." };

  const base = await lerVendas();
  const escopo = vendasDoEscopo(base.vendas, s, await carregarEstrutura());
  const achadas = escopo.filter((v) =>
    modo === "CONTRATO" ? soDigitos(v.contrato) === alvo : soDigitos(v.cpf) === alvo
  );

  return achadas.slice(0, 20).map((v) => ({
    linha: v.linha,
    contrato: v.contrato,
    cliente: v.cliente,
    cpf: v.cpf,
    credito: v.credito,
    supervisao: v.supervisao,
    operador: v.operador,
    data: v.data,
  }));
}

/* ─── Anexos ────────────────────────────────────────────────────────── */

function arquivosDo(form: FormData): File[] {
  return form.getAll("anexos").filter((f): f is File => f instanceof File && f.size > 0);
}

function validarAnexos(arquivos: File[]): string | null {
  const total = arquivos.reduce((s, f) => s + f.size, 0);
  if (total > LIMITE_ANEXOS_BYTES) return "Os anexos passam de 4 MB. Envie menos arquivos ou arquivos menores.";
  if (arquivos.length > 10) return "Envie no máximo 10 arquivos por vez.";
  return null;
}

async function guardarAnexos(chamadoId: number, mensagemId: number, arquivos: File[]): Promise<string[]> {
  const falhas: string[] = [];
  for (const f of arquivos) {
    const nomeSeguro = f.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.\-]+/g, "_").slice(-80);
    const caminho = `${chamadoId}/${randomUUID()}-${nomeSeguro}`;
    const { error } = await banco()
      .storage.from(BUCKET_ANEXOS)
      .upload(caminho, Buffer.from(await f.arrayBuffer()), {
        contentType: f.type || "application/octet-stream",
        upsert: false,
      });
    if (error) {
      falhas.push(f.name);
      continue;
    }
    await banco().from("chamados_anexos").insert({
      chamado_id: chamadoId,
      mensagem_id: mensagemId,
      nome: f.name,
      caminho,
      tamanho: f.size,
      tipo_mime: f.type || null,
    });
  }
  return falhas;
}

/* ─── Aviso por e-mail ──────────────────────────────────────────────── */

async function avisar(
  c: Chamado,
  titulo: string,
  autor: { id: string; nome: string },
  mensagem: string
): Promise<string | null> {
  const destinos = await emailsEnvolvidos(c, autor.id);
  if (destinos.length === 0) return null;
  const linhas = [
    { rotulo: "Chamado", valor: `#${c.id}` },
    { rotulo: "Tipo", valor: c.tipo },
    { rotulo: "Cliente", valor: c.cliente_nome ?? "—" },
    { rotulo: "Contrato", valor: c.contrato ?? "—" },
    { rotulo: "Crédito", valor: c.credito ? moeda(c.credito) : "—" },
    { rotulo: "Prioridade", valor: c.prioridade ?? "A definir" },
    { rotulo: "Por", valor: autor.nome },
  ];

  const resultados = await Promise.all(
    destinos.map((para) =>
      enviarEmail({
        para,
        assunto: `[Chamado #${c.id}] ${titulo} — ${c.cliente_nome ?? c.tipo}`,
        titulo,
        linhas,
        mensagem,
        botao: { texto: "Abrir o chamado", url: `${urlDoPainel()}/chamados/${c.id}` },
      })
    )
  );
  const falha = resultados.find((r) => !r.enviado);
  return falha ? `o aviso por e-mail não foi enviado (${falha.motivo})` : null;
}

/* ─── Abrir chamado ─────────────────────────────────────────────────── */

export async function abrirChamado(_e: Estado, form: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const q = quem(s);

  const linha = Number(form.get("linha"));
  const contrato = String(form.get("contrato") ?? "");
  const tipo = String(form.get("tipo") ?? "");
  const descricao = String(form.get("descricao") ?? "").trim();
  const destinoId = String(form.get("destino_usuario_id") ?? "");
  const prioridade = q.ehAdm ? String(form.get("prioridade") ?? "") : "";
  const arquivos = arquivosDo(form);

  if (!(TIPOS_SOLICITACAO as readonly string[]).includes(tipo)) return { erro: "Escolha o tipo de solicitação." };
  if (!descricao) return { erro: "Descreva a solicitação." };
  if (descricao.length > 8000) return { erro: "Descrição muito longa." };
  if (prioridade && !PRIORIDADES[prioridade]) return { erro: "Prioridade inválida." };
  const erroAnexo = validarAnexos(arquivos);
  if (erroAnexo) return { erro: erroAnexo };

  // A venda: confere de novo na planilha e no escopo de quem abre.
  const base = await lerVendas();
  const venda = vendasDoEscopo(base.vendas, s, await carregarEstrutura()).find(
    (v) => v.linha === linha && v.contrato === contrato
  );
  if (!venda) return { erro: "Não encontrei essa venda (a planilha pode ter mudado). Busque de novo." };

  // Destino: tipo OUTROS e o master escolhem a pessoa; o resto vai para o ADM (master).
  const escolhe = tipo === "OUTROS" || q.ehAdm;
  let destinoNome: string | null = null;
  if (escolhe) {
    if (!destinoId || destinoId === s.id) return { erro: "Escolha para quem vai o chamado." };
    const { data: d } = await banco()
      .from("usuarios")
      .select("id, nome, ativo")
      .eq("id", destinoId)
      .maybeSingle();
    if (!d || !d.ativo) return { erro: "Destinatário inválido." };
    destinoNome = d.nome;
  }

  const { data: novo, error } = await banco()
    .from("chamados")
    .insert({
      criado_por_id: s.id,
      criado_por_nome: s.nome,
      tipo,
      descricao,
      status: "ABERTO",
      prioridade: prioridade || null,
      prazo_limite: prioridade ? prazoPara(prioridade) : null,
      destino_adm: !escolhe,
      destino_usuario_id: escolhe ? destinoId : null,
      destino_nome: escolhe ? destinoNome : "ADM (master)",
      vez_adm: !escolhe,
      vez_usuario_id: escolhe ? destinoId : null,
      linha_planilha: venda.linha,
      contrato: venda.contrato,
      cliente_nome: venda.cliente,
      cliente_cpf: venda.cpf,
      credito: venda.credito,
      supervisao: venda.supervisao,
      operador: venda.operador,
      data_venda: venda.data,
      ultima_mensagem: descricao.slice(0, 500),
    })
    .select("id")
    .single();
  if (error || !novo) return { erro: "Não foi possível abrir o chamado." };

  const { data: msg } = await banco()
    .from("chamados_mensagens")
    .insert({ chamado_id: novo.id, autor_id: s.id, autor_nome: s.nome, mensagem: descricao })
    .select("id")
    .single();

  const falhas = msg && arquivos.length ? await guardarAnexos(novo.id, msg.id, arquivos) : [];
  const chamado = await chamadoPorId(novo.id);
  const falhaEmail = chamado ? await avisar(chamado, "Novo chamado", { id: s.id, nome: s.nome }, descricao) : null;

  revalidatePath("/chamados", "layout");
  const avisos = [
    falhas.length ? `não consegui guardar: ${falhas.join(", ")}` : "",
    falhaEmail ?? "",
  ].filter(Boolean);
  redirect(`/chamados/${novo.id}${avisos.length ? `?aviso=${encodeURIComponent(avisos.join("; "))}` : "?novo=1"}`);
}

/* ─── Responder (e, se for o master, mudar status/prioridade) ───────── */

export async function responderChamado(_e: Estado, form: FormData): Promise<Estado> {
  const s = await exigirSessao();
  const q = quem(s);
  const id = Number(form.get("id"));
  const mensagem = String(form.get("mensagem") ?? "").trim();
  const arquivos = arquivosDo(form);

  const c = await chamadoPorId(id);
  if (!c || !podeVer(c, q)) return { erro: "Chamado não encontrado." };
  if (finalizado(c)) return { erro: "Este chamado já foi finalizado e não recebe mais respostas." };
  if (!mensagem) return { erro: "Escreva a resposta." };
  if (mensagem.length > 8000) return { erro: "Resposta muito longa." };
  const erroAnexo = validarAnexos(arquivos);
  if (erroAnexo) return { erro: erroAnexo };

  // Status: o master escolhe; os demais, ao responder, devolvem para "aguardando resposta".
  let status = c.status;
  let prioridade = c.prioridade;
  let prazo = c.prazo_limite;
  if (q.ehAdm) {
    const st = String(form.get("status") ?? c.status);
    if ((STATUS_OPCOES as readonly string[]).includes(st)) status = st;
    const pr = limpar(String(form.get("prioridade") ?? ""));
    if (pr && PRIORIDADES[pr] && pr !== c.prioridade) {
      prioridade = pr;
      prazo = prazoPara(pr);
    }
  } else {
    status = "AGUARDANDO RESPOSTA";
  }

  // A vez alterna: quem abriu responde → vai para o destino; outro responde → volta para quem abriu.
  const autorEhCriador = c.criado_por_id === s.id;
  const vez = autorEhCriador
    ? { vez_adm: c.destino_adm, vez_usuario_id: c.destino_adm ? null : c.destino_usuario_id }
    : { vez_adm: false, vez_usuario_id: c.criado_por_id };

  const agora = new Date().toISOString();
  const fim = STATUS_FINALIZADOS.includes(status);
  const { error } = await banco()
    .from("chamados")
    .update({
      status,
      prioridade,
      prazo_limite: prazo,
      ...vez,
      ultima_mensagem: mensagem.slice(0, 500),
      atualizado_em: agora,
      finalizado_em: fim ? agora : null,
    })
    .eq("id", c.id);
  if (error) return { erro: "Não foi possível salvar a resposta." };

  const { data: msg } = await banco()
    .from("chamados_mensagens")
    .insert({
      chamado_id: c.id,
      autor_id: s.id,
      autor_nome: s.nome,
      mensagem,
      status_novo: status !== c.status ? status : null,
      prioridade_nova: prioridade !== c.prioridade ? prioridade : null,
    })
    .select("id")
    .single();

  const falhas = msg && arquivos.length ? await guardarAnexos(c.id, msg.id, arquivos) : [];
  const atualizado = await chamadoPorId(c.id);
  const falhaEmail = atualizado
    ? await avisar(
        atualizado,
        fim ? `Chamado ${status.toLowerCase()}` : "Nova resposta no chamado",
        { id: s.id, nome: s.nome },
        mensagem
      )
    : null;

  revalidatePath("/chamados", "layout");
  const avisos = [falhas.length ? `não consegui guardar: ${falhas.join(", ")}` : "", falhaEmail ?? ""].filter(Boolean);
  return avisos.length ? { ok: true, aviso: `Resposta enviada, mas ${avisos.join("; ")}.` } : { ok: true };
}
