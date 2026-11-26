import "server-only";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import type { Venda } from "./planilha";
import { VALOR_DA_COTA } from "./formato";
import { LOGO_PNG_BASE64 } from "./logo-png";

/**
 * Relatório de fechamento das equipes de vendas — porte do que o painel em
 * Streamlit gera hoje (relatorios.py, bloco "Fechamento das Equipes de Vendas"):
 *
 *  - só vendas com STATUS "ATIVO", dentro do período, da equipe e da comissão
 *    escolhidas;
 *  - Excel com uma aba por supervisão, uma aba por vendedor e a aba
 *    "VENDAS TOTAIS";
 *  - PDF com o resumo por vendedor e as assinaturas.
 */

export const LIDER_IMEDIATO_PADRAO = "Leonardo Okubo";

export type ParametrosFechamento = {
  de: string;
  ate: string;
  equipe: string; // "" = todas
  comissao: string; // "" = todas
  emissao: string;
};

export type LinhaFechamento = Venda & { cotas: number };

export function filtrarFechamento(vendas: Venda[], p: ParametrosFechamento): LinhaFechamento[] {
  return vendas
    .filter(
      (v) =>
        v.data >= p.de &&
        v.data <= p.ate &&
        v.status === "ATIVO" &&
        (!p.equipe || v.supervisao === p.equipe) &&
        (!p.comissao || v.comissao === p.comissao)
    )
    .map((v) => ({ ...v, cotas: v.credito / VALOR_DA_COTA }))
    .sort(
      (a, b) =>
        a.supervisao.localeCompare(b.supervisao) ||
        a.operador.localeCompare(b.operador) ||
        a.data.localeCompare(b.data)
    );
}

const br = (iso: string) => iso.split("-").reverse().join("/");
const dinheiro = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num2 = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function nomeArquivo(p: ParametrosFechamento): string {
  const equipe = (p.equipe || "todas_equipes").toLowerCase().replace(/[^a-z0-9]+/g, "_");
  return `fechamento_${equipe}_${br(p.de).replace(/\//g, "-")}_a_${br(p.ate).replace(/\//g, "-")}`;
}

/* ═══ Excel ═════════════════════════════════════════════════════════════ */

const FINO = { style: "thin" as const, color: { argb: "FF000000" } };
const BORDA = { top: FINO, left: FINO, bottom: FINO, right: FINO };
const CINZA = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFD9D9D9" } };
const AMARELO = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFFFF200" } };
const CENTRO = { horizontal: "center" as const, vertical: "middle" as const };
const MOEDA = '"R$" #,##0.00';

export async function montarExcel(linhas: LinhaFechamento[], p: ParametrosFechamento): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Painel Luzmana";
  const logo = wb.addImage({ base64: LOGO_PNG_BASE64, extension: "png" });
  const rodape = `Emitido em ${br(p.emissao)}  |  Período do filtro: ${br(p.de)} a ${br(p.ate)}`;

  // Nomes de aba: no máximo 31 caracteres, sem []:*?/\ e sem repetir
  // (a mesma pessoa pode ser supervisora e vendedora).
  const usados = new Set<string>();
  const nomeAba = (bruto: string) => {
    const base = (bruto.replace(/[[\]:*?/\\]/g, " ").trim() || "ABA").slice(0, 31);
    let nome = base;
    for (let i = 2; usados.has(nome.toUpperCase()); i++) {
      const sufixo = ` (${i})`;
      nome = `${base.slice(0, 31 - sufixo.length)}${sufixo}`;
    }
    usados.add(nome.toUpperCase());
    return nome;
  };

  const novaAba = (nome: string) => {
    const ws = wb.addWorksheet(nomeAba(nome), { views: [{ showGridLines: false }] });
    ws.headerFooter.oddFooter = `&C${rodape}`;
    return ws;
  };

  const cabecalhoPadrao = (ws: ExcelJS.Worksheet, titulo: string) => {
    ws.getRow(1).height = 46;
    ws.getRow(2).height = 10;
    ws.addImage(logo, { tl: { col: 0.15, row: 0.1 }, ext: { width: 56, height: 56 } });
    ws.mergeCells("C1:G1");
    const c = ws.getCell("C1");
    c.value = titulo;
    c.font = { bold: true, size: 16 };
    c.alignment = CENTRO;
  };

  const identificacao = (ws: ExcelJS.Worksheet, colaborador: string, lider: string, cotas: number) => {
    const rotulos = ["Colaborador", "Líder imediato", "Departamento", "Cotas a receber", "Vendas negativas"];
    const valores: (string | number)[] = [colaborador, lider, "VENDAS", Math.round(cotas * 100) / 100, 0];
    rotulos.forEach((r, i) => {
      const a = ws.getCell(4 + i, 1);
      const b = ws.getCell(4 + i, 2);
      a.value = r;
      a.font = { bold: true };
      b.value = valores[i];
      for (const cel of [a, b]) {
        cel.border = BORDA;
        cel.alignment = CENTRO;
      }
    });
    ws.getCell("B7").numFmt = "0.00";
  };

  const bonusEAssinaturas = (ws: ExcelJS.Worksheet, linhaTotal: number) => {
    const b1 = linhaTotal + 2;
    const b2 = linhaTotal + 3;
    ws.getCell(b1, 6).value = "Valor de Comissão:";
    ws.getCell(b2, 6).value = "Valor de Premiação:";
    ws.getCell(b1, 7).fill = AMARELO;
    ws.getCell(b2, 7).fill = AMARELO;

    const ass = b2 + 4;
    ws.mergeCells(ass - 1, 2, ass - 1, 4);
    ws.mergeCells(ass - 1, 5, ass - 1, 7);
    ws.mergeCells(ass, 2, ass, 4);
    ws.mergeCells(ass, 5, ass, 7);
    ws.getCell(ass - 1, 2).value = "_____________________________________";
    ws.getCell(ass - 1, 5).value = "_____________________________________";
    ws.getCell(ass, 2).value = "Assinatura do colaborador";
    ws.getCell(ass, 5).value = "Assinatura da direção";
    for (const [l, c] of [[ass - 1, 2], [ass - 1, 5], [ass, 2], [ass, 5]]) {
      ws.getCell(l, c).alignment = { horizontal: "center" };
    }
  };

  const cabecalhoTabela = (ws: ExcelJS.Worksheet, linha: number, colIni: number, titulos: string[]) => {
    titulos.forEach((t, i) => {
      const c = ws.getCell(linha, colIni + i);
      c.value = t;
      c.font = { bold: true };
      c.fill = CINZA;
      c.alignment = CENTRO;
      c.border = BORDA;
    });
  };

  const supervisoes = [...new Set(linhas.map((l) => l.supervisao).filter(Boolean))].sort();

  if (supervisoes.length === 0) {
    const ws = novaAba("FECHAMENTO");
    ws.getCell("A1").value = "Nenhum dado encontrado para os filtros selecionados.";
  }

  for (const sup of supervisoes) {
    const daSup = linhas.filter((l) => l.supervisao === sup);

    /* Aba da supervisão: resumo por colaborador */
    const ws = novaAba(sup);
    [16, 18, 16, 28, 14, 18, 18, 14].forEach((w, i) => (ws.getColumn(i + 1).width = w));
    cabecalhoPadrao(ws, `Fechamento Supervisor - ${sup}`);
    identificacao(ws, sup, LIDER_IMEDIATO_PADRAO, daSup.reduce((s, l) => s + l.cotas, 0));
    cabecalhoTabela(ws, 10, 2, ["COLABORADOR", "COTAS", "NEGATIVAS", "FATURAMENTO"]);

    const resumo = new Map<string, { cotas: number; fat: number }>();
    for (const l of daSup) {
      const a = resumo.get(l.operador) ?? { cotas: 0, fat: 0 };
      a.cotas += l.cotas;
      a.fat += l.credito;
      resumo.set(l.operador, a);
    }
    const ordenado = [...resumo.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    let linha = 11;
    for (const [nome, d] of ordenado) {
      const vals = [nome, Math.round(d.cotas * 100) / 100, 0, d.fat];
      vals.forEach((v, i) => {
        const c = ws.getCell(linha, 2 + i);
        c.value = v;
        c.border = BORDA;
        c.alignment = CENTRO;
      });
      ws.getCell(linha, 3).numFmt = "0.00";
      ws.getCell(linha, 5).numFmt = MOEDA;
      linha++;
    }
    const totCotas = ordenado.reduce((s, [, d]) => s + d.cotas, 0);
    const totFat = ordenado.reduce((s, [, d]) => s + d.fat, 0);
    ["TOTAL", Math.round(totCotas * 100) / 100, 0, totFat].forEach((v, i) => {
      const c = ws.getCell(linha, 2 + i);
      c.value = v;
      c.font = { bold: true };
      c.fill = CINZA;
      c.border = BORDA;
      c.alignment = CENTRO;
    });
    ws.getCell(linha, 3).numFmt = "0.00";
    ws.getCell(linha, 5).numFmt = MOEDA;
    bonusEAssinaturas(ws, linha);

    /* Uma aba por vendedor */
    for (const [vendedor] of ordenado) {
      const doVend = daSup.filter((l) => l.operador === vendedor);
      const wv = novaAba(vendedor);
      [16, 16, 16, 30, 14, 18, 18, 14].forEach((w, i) => (wv.getColumn(i + 1).width = w));
      cabecalhoPadrao(wv, "Fechamento de vendas");
      identificacao(wv, vendedor, sup, doVend.reduce((s, l) => s + l.cotas, 0));
      cabecalhoTabela(wv, 10, 2, ["EMPRESA", "DATA", "CLIENTE", "COTAS", "CONTRATO", "VALOR"]);
      let lv = 11;
      for (const l of doVend) {
        [l.produto, br(l.data), l.cliente, Math.round(l.cotas * 100) / 100, l.contrato, l.credito].forEach((v, i) => {
          const c = wv.getCell(lv, 2 + i);
          c.value = v;
          c.border = BORDA;
          c.alignment = CENTRO;
        });
        wv.getCell(lv, 5).numFmt = "0.00";
        wv.getCell(lv, 7).numFmt = MOEDA;
        lv++;
      }
      wv.getCell(lv, 4).value = "TOTAL COTAS:";
      wv.getCell(lv, 5).value = Math.round(doVend.reduce((s, l) => s + l.cotas, 0) * 100) / 100;
      wv.getCell(lv, 6).value = "TOTAL:";
      wv.getCell(lv, 7).value = doVend.reduce((s, l) => s + l.credito, 0);
      for (const col of [4, 5, 6, 7]) {
        const c = wv.getCell(lv, col);
        c.border = BORDA;
        c.alignment = CENTRO;
        if (col === 4 || col === 6) c.font = { bold: true };
      }
      wv.getCell(lv, 5).numFmt = "0.00";
      wv.getCell(lv, 7).numFmt = MOEDA;
      bonusEAssinaturas(wv, lv);
    }
  }

  /* Vendas totais */
  if (supervisoes.length > 0) {
    const wt = novaAba("VENDAS TOTAIS");
    const titulos = ["SUPERVISÃO", "OPERADOR(A)", "EMPRESA", "DATA", "CLIENTE", "COTAS", "CONTRATO", "VALOR", "COMISSÃO"];
    [22, 22, 14, 14, 35, 12, 16, 16, 18].forEach((w, i) => (wt.getColumn(i + 1).width = w));
    cabecalhoTabela(wt, 3, 1, titulos);
    let lt = 4;
    for (const l of linhas) {
      [l.supervisao, l.operador, l.produto, br(l.data), l.cliente, Math.round(l.cotas * 100) / 100, l.contrato, l.credito, l.comissao].forEach(
        (v, i) => {
          const c = wt.getCell(lt, 1 + i);
          c.value = v;
          c.border = BORDA;
          c.alignment = CENTRO;
        }
      );
      wt.getCell(lt, 6).numFmt = "0.00";
      wt.getCell(lt, 8).numFmt = MOEDA;
      lt++;
    }
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}

/* ═══ PDF ═══════════════════════════════════════════════════════════════ */

export function gerarPdf(linhas: LinhaFechamento[], p: ParametrosFechamento): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 34 });
    const partes: Buffer[] = [];
    doc.on("data", (c: Buffer) => partes.push(c));
    doc.on("end", () => resolve(Buffer.concat(partes)));
    doc.on("error", reject);

    const largura = doc.page.width;
    const altura = doc.page.height;
    const mx = 34;

    const rodape = () => {
      // O rodapé fica abaixo da margem; sem zerar a margem o pdfkit abriria
      // uma página nova só para ele.
      const margemBaixo = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor("#000")
        .text(
          `Emitido em ${br(p.emissao)}  |  Período do filtro: ${br(p.de)} a ${br(p.ate)}`,
          0,
          altura - 28,
          { width: largura, align: "center", lineBreak: false }
        );
      doc.page.margins.bottom = margemBaixo;
    };

    try {
      doc.image(Buffer.from(LOGO_PNG_BASE64, "base64"), mx, 22, { width: 48, height: 48 });
    } catch {
      /* sem logo, o relatório sai igual */
    }

    doc.font("Helvetica-Bold").fontSize(18).fillColor("#000");
    doc.text("Relatório de Fechamento de Vendas", 0, 34, { width: largura, align: "center" });

    const total = linhas.reduce((s, l) => s + l.credito, 0);
    const cotas = linhas.reduce((s, l) => s + l.cotas, 0);

    let y = 88;
    doc.font("Helvetica").fontSize(11).text(`Equipe: ${p.equipe || "TODAS AS EQUIPES"}`, mx, y);
    y += 22;
    doc.font("Helvetica-Bold").fontSize(11);
    doc.text(`Total de vendas válidas: ${linhas.length}`, mx, y);
    y += 16;
    doc.text(`Crédito total: ${dinheiro(total)}`, mx, y);
    y += 16;
    doc.text(`Total de cotas: ${num2(cotas)}`, mx, y);
    y += 28;
    doc.fontSize(12).text("Resumo por vendedor", mx, y);
    y += 20;

    const resumo = new Map<string, { vendas: number; cotas: number; fat: number }>();
    for (const l of linhas) {
      const a = resumo.get(l.operador) ?? { vendas: 0, cotas: 0, fat: 0 };
      a.vendas += 1;
      a.cotas += l.cotas;
      a.fat += l.credito;
      resumo.set(l.operador, a);
    }
    const linhasTabela = [...resumo.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([nome, d]) => [nome, String(d.vendas), num2(d.cotas), dinheiro(d.fat)]);

    const cm = 28.35;
    const larguras = [9 * cm, 2.5 * cm, 3 * cm, 4 * cm];
    const alturaLinha = 18;
    const titulos = ["COLABORADOR", "VENDAS", "COTAS", "FATURAMENTO"];

    const desenharLinha = (valores: string[], cabecalho: boolean) => {
      let x = mx;
      if (cabecalho) {
        doc.rect(mx, y, larguras.reduce((s, w) => s + w, 0), alturaLinha).fillAndStroke("#D9D9D9", "#000");
      }
      doc.fillColor("#000").font(cabecalho ? "Helvetica-Bold" : "Helvetica").fontSize(cabecalho ? 9 : 8);
      valores.forEach((v, i) => {
        if (!cabecalho) doc.rect(x, y, larguras[i], alturaLinha).stroke("#000");
        doc.text(v.slice(0, 40), x, y + 5, { width: larguras[i], align: "center", lineBreak: false });
        x += larguras[i];
      });
      y += alturaLinha;
    };

    desenharLinha(titulos, true);
    for (const l of linhasTabela) {
      if (y > altura - 110) {
        rodape();
        doc.addPage();
        y = 40;
        desenharLinha(titulos, true);
      }
      desenharLinha(l, false);
    }

    y += 34;
    if (y > altura - 70) {
      rodape();
      doc.addPage();
      y = 60;
    }
    doc.font("Helvetica").fontSize(10).fillColor("#000");
    doc.text("_____________________________________", mx, y, { lineBreak: false });
    doc.text("_____________________________________", mx + 9.5 * cm, y, { lineBreak: false });
    y += 14;
    doc.text("Assinatura do colaborador", mx + 1 * cm, y, { lineBreak: false });
    doc.text("Assinatura da direção", mx + 10.5 * cm, y, { lineBreak: false });

    rodape();
    doc.end();
  });
}
