import "server-only";
import { readFile } from "node:fs/promises";
import { JWT } from "google-auth-library";
import { chaveNome, limpar } from "./texto";

/**
 * As vendas vêm da planilha "ACOMPANHAMENTO VENDAS - LUZMANA" (Google Sheets),
 * aba "VENDAS -LM" — a mesma que o painel em Streamlit lê hoje. O painel só LÊ:
 * nada é gravado na planilha.
 *
 * Quem lê é a conta de serviço do Google (GOOGLE_SERVICE_ACCOUNT_EMAIL). A
 * planilha precisa estar compartilhada com esse e-mail como leitor.
 *
 * As colunas são achadas pelo NOME do cabeçalho, não pela posição: inserir
 * uma coluna nova na planilha não quebra o painel.
 *
 * Fica guardada na memória do servidor por alguns minutos para não consultar o
 * Google a cada clique. O botão "Atualizar dados" força uma nova leitura.
 */

export type Venda = {
  /** Linha na planilha (1 = cabeçalho). Serve para abrir a ficha. */
  linha: number;
  produto: string;
  /** Data da venda em ISO (AAAA-MM-DD). */
  data: string;
  cliente: string;
  cpf: string;
  contrato: string;
  supervisao: string;
  operador: string;
  credito: number;
  auditoria: string;
  comissao: string;
  fase: string;
  status: string;
  documento: string;
  pagamento: string;
  assinatura: string;
  /** Coluna ID: o ID do lead que gerou a venda (quando veio de lead). */
  idLead: string;
  telefone: string;
};

/** A linha inteira, com todas as colunas — usada na ficha do cliente. */
export type LinhaCompleta = { cabecalhos: string[]; valores: string[] };

type Base = {
  vendas: Venda[];
  cabecalhos: string[];
  linhas: string[][];
  lidaEm: number;
  /** Números das linhas descartadas por não terem DATA VENDA válida. */
  semData: number[];
};

const VALIDADE_MS = 3 * 60 * 1000;
let guardada: Base | null = null;
let emAndamento: Promise<Base> | null = null;

/** Valores padrão para célula vazia — os mesmos do painel em Streamlit. */
const PADRAO = {
  supervisao: "SEM SUPERVISÃO",
  operador: "SEM OPERADOR",
  auditoria: "SEM AUDITORIA",
  status: "SEM STATUS",
};

export async function lerVendas(forcar = false): Promise<Base> {
  if (!forcar && guardada && Date.now() - guardada.lidaEm < VALIDADE_MS) {
    return guardada;
  }
  if (!emAndamento) {
    emAndamento = buscarBase()
      .then((b) => {
        guardada = b;
        return b;
      })
      .finally(() => {
        emAndamento = null;
      });
  }
  return emAndamento;
}

export async function linhaCompleta(linha: number): Promise<LinhaCompleta | null> {
  const base = await lerVendas();
  const valores = base.linhas[linha - 2];
  if (!valores) return null;
  return { cabecalhos: base.cabecalhos, valores };
}

/* ─── Leitura ──────────────────────────────────────────────────────────── */

async function buscarBase(): Promise<Base> {
  const tabela = process.env.PLANILHA_LOCAL_CSV
    ? await lerCsvLocal(process.env.PLANILHA_LOCAL_CSV)
    : await lerGoogle();

  const [cabecalhoCru, ...linhas] = tabela;
  const cabecalhos = (cabecalhoCru ?? []).map((c) => limpar(c));
  const indice = (nome: string) =>
    cabecalhos.findIndex((c) => chaveNome(c) === chaveNome(nome));

  const col = {
    produto: indice("PRODUTO"),
    data: indice("DATA VENDA"),
    cliente: indice("NOME CLIENTE"),
    cpf: indice("CPF"),
    contrato: indice("CONTRATO"),
    supervisao: indice("SUPERVISÃO"),
    operador: indice("OPERADOR(A)"),
    credito: indice("CRÉDITO"),
    auditoria: indice("AUDITORIA"),
    comissao: indice("COMISSÃO"),
    fase: indice("FASE"),
    status: indice("STATUS"),
    documento: indice("DOCUMENTO"),
    pagamento: indice("PAGAMENTO"),
    assinatura: indice("ASSINATURA CONTRATO"),
    idLead: indice("ID"),
    telefone: indice("TELEFONE"),
  };

  if (col.data < 0 || col.credito < 0) {
    throw new Error(
      "A aba de vendas não tem as colunas obrigatórias 'DATA VENDA' e 'CRÉDITO'."
    );
  }

  const pegar = (l: string[], i: number) => (i >= 0 ? limpar(l[i]) : "");
  const maiusculo = (l: string[], i: number, padrao = "") =>
    pegar(l, i).toUpperCase() || padrao;

  const vendas: Venda[] = [];
  const semData: number[] = [];

  linhas.forEach((l, i) => {
    if (l.every((c) => !limpar(c))) return; // linha vazia
    const data = dataIso(pegar(l, col.data));
    if (!data) {
      semData.push(i + 2);
      return;
    }
    vendas.push({
      linha: i + 2,
      produto: maiusculo(l, col.produto),
      data,
      cliente: maiusculo(l, col.cliente, "NÃO INFORMADO"),
      cpf: pegar(l, col.cpf),
      contrato: pegar(l, col.contrato),
      supervisao: maiusculo(l, col.supervisao, PADRAO.supervisao),
      operador: maiusculo(l, col.operador, PADRAO.operador),
      credito: numeroBrl(pegar(l, col.credito)),
      auditoria: maiusculo(l, col.auditoria, PADRAO.auditoria),
      comissao: maiusculo(l, col.comissao),
      fase: maiusculo(l, col.fase),
      status: maiusculo(l, col.status, PADRAO.status),
      documento: maiusculo(l, col.documento),
      pagamento: maiusculo(l, col.pagamento),
      assinatura: maiusculo(l, col.assinatura),
      idLead: pegar(l, col.idLead).toLowerCase(),
      telefone: pegar(l, col.telefone),
    });
  });

  return { vendas, cabecalhos, linhas, lidaEm: Date.now(), semData };
}

async function lerGoogle(): Promise<string[][]> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const chave = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const id = process.env.PLANILHA_VENDAS_ID;
  if (!email || !chave || !id) {
    throw new Error(
      "Faltam GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY e/ou PLANILHA_VENDAS_ID nas variáveis de ambiente."
    );
  }

  const cliente = new JWT({
    email,
    key: chave,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });

  // A aba já mudou de nome antes ("VENDAS", "VENDAS -LM"); tenta as conhecidas.
  const abas = [
    process.env.PLANILHA_VENDAS_ABA,
    "VENDAS -LM",
    "VENDAS-LM",
    "VENDAS",
  ].filter((a, i, todas): a is string => Boolean(a) && todas.indexOf(a) === i);

  let ultimoErro: unknown = null;
  for (const aba of abas) {
    const faixa = encodeURIComponent(`'${aba}'!A1:AZ`);
    try {
      const resposta = await cliente.request<{ values?: string[][] }>({
        url: `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${faixa}?valueRenderOption=FORMATTED_VALUE&majorDimension=ROWS`,
      });
      return resposta.data.values ?? [];
    } catch (erro) {
      ultimoErro = erro;
      const status = (erro as { status?: number; response?: { status?: number } })
        ?.response?.status;
      // 400 = aba com outro nome: tenta a próxima. Outro erro: para aqui.
      if (status !== 400) break;
    }
  }

  const resposta = (ultimoErro as {
    response?: { status?: number; data?: { error?: { message?: string } } };
  })?.response;
  const status = resposta?.status;
  const motivo = resposta?.data?.error?.message ?? "";
  if (/has not been used|is disabled|SERVICE_DISABLED/i.test(motivo)) {
    throw new Error(
      `A API do Google Sheets está desligada no projeto Google da conta ${email}. Ative a "Google Sheets API" no Google Cloud desse projeto.`
    );
  }
  if (status === 403 || status === 404) {
    throw new Error(
      `O Google recusou a leitura da planilha (${status}). Compartilhe a planilha com ${email} como leitor.`
    );
  }
  throw new Error(
    `Não consegui ler a planilha de vendas: ${(ultimoErro as Error)?.message ?? "erro desconhecido"}`
  );
}

/** Só para rodar no computador sem o Google: um CSV com o mesmo cabeçalho da aba. */
async function lerCsvLocal(caminho: string): Promise<string[][]> {
  const texto = (await readFile(caminho, "utf8")).replace(/^﻿/, "");
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo || linha.length) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas;
}

/* ─── Conversões ───────────────────────────────────────────────────────── */

/** "03/12/2025" → "2025-12-03". Data inválida → "". */
export function dataIso(texto: string): string {
  const m = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return "";
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  let ano = Number(m[3]);
  if (ano < 100) ano += 2000;
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return "";
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCMonth() !== mes - 1) return "";
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

/** "R$ 120.000,00" → 120000. Aceita também "120000" e "120.000". */
export function numeroBrl(texto: string): number {
  const limpo = texto.replace(/[R$\s]/g, "");
  if (!limpo) return 0;
  const normal = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(limpo)
      ? limpo.replace(/\./g, "")
      : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? n : 0;
}
