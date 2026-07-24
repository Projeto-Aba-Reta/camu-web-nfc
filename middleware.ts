import { NextResponse, type NextRequest } from 'next/server';

import { updateSession } from '@/lib/supabase/middleware';

/**
 * Renova a sessão em toda requisição do dashboard e da área da Camu, e manda
 * quem não tem sessão para o login guardando a rota pedida.
 *
 * A página pública `/{client}/{code}` fica fora do matcher: ela é anônima por
 * definição e não deve pagar o custo de validar sessão.
 */
export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);

  if (!user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set(
      'next',
      request.nextUrl.pathname + request.nextUrl.search,
    );
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ['/app/:path*', '/admin/:path*'],
};
