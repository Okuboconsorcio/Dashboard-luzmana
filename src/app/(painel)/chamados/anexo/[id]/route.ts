import { NextResponse, type NextRequest } from "next/server";
import { banco } from "@/lib/banco";
import { lerSessao } from "@/lib/sessao";
import { podeVer } from "@/lib/chamados";
import { BUCKET_ANEXOS, chamadoPorId, quem } from "@/lib/chamados-servidor";

/**
 * Download de anexo: confere se a pessoa pode ver o chamado e manda para um
 * link temporário (1 minuto) do Storage. O bucket é privado.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const s = await lerSessao();
  if (!s) return new NextResponse("Entre no painel para baixar o anexo.", { status: 401 });

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Anexo inválido.", { status: 400 });

  const { data: anexo } = await banco()
    .from("chamados_anexos")
    .select("chamado_id, nome, caminho")
    .eq("id", id)
    .maybeSingle();
  if (!anexo) return new NextResponse("Anexo não encontrado.", { status: 404 });

  const chamado = await chamadoPorId(anexo.chamado_id);
  if (!chamado || !podeVer(chamado, quem(s))) return new NextResponse("Sem permissão.", { status: 403 });

  const { data, error } = await banco()
    .storage.from(BUCKET_ANEXOS)
    .createSignedUrl(anexo.caminho, 60, { download: anexo.nome });
  if (error || !data) return new NextResponse("Não foi possível abrir o anexo.", { status: 500 });

  return NextResponse.redirect(data.signedUrl);
}
