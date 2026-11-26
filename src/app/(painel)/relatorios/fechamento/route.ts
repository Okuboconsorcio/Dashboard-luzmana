import { NextResponse, type NextRequest } from "next/server";
import { lerSessao } from "@/lib/sessao";
import { lerVendas } from "@/lib/planilha";
import { filtrarFechamento, gerarPdf, montarExcel, nomeArquivo } from "@/lib/fechamento";
import { hojeIso } from "@/lib/ciclos";

/** Baixa o fechamento em .xlsx ou .pdf. Só master e diretoria. */
export async function GET(req: NextRequest) {
  const s = await lerSessao();
  if (!s?.gestor) return new NextResponse("Sem permissão.", { status: 403 });

  const q = req.nextUrl.searchParams;
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const p = {
    de: q.get("de") ?? "",
    ate: q.get("ate") ?? "",
    equipe: q.get("equipe") ?? "",
    comissao: q.get("comissao") ?? "",
    emissao: q.get("emissao") || hojeIso(),
  };
  if (!iso.test(p.de) || !iso.test(p.ate) || !iso.test(p.emissao) || p.de > p.ate) {
    return new NextResponse("Período inválido.", { status: 400 });
  }

  const linhas = filtrarFechamento((await lerVendas()).vendas, p);
  const nome = nomeArquivo(p);

  if (q.get("formato") === "pdf") {
    const pdf = await gerarPdf(linhas, p);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nome}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const xlsx = await montarExcel(linhas, p);
  return new NextResponse(new Uint8Array(xlsx), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nome}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
