import { NextResponse, type NextRequest } from "next/server";

/**
 * Checagem rápida: sem o cookie de sessão, qualquer tela vai para o login.
 * A conferência de verdade (assinatura, usuário ativo, tipo) acontece em
 * lib/sessao.ts, em cada tela e em cada ação.
 */
export function proxy(request: NextRequest) {
  const temSessao = request.cookies.has("painel_luzmana_sessao");
  const { pathname } = request.nextUrl;

  if (!temSessao && pathname !== "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|logo-luzmana.png|robots.txt).*)",
  ],
};
