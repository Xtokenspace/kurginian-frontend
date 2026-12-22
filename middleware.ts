import { NextRequest, NextResponse } from 'next/server';

const NOINDEX_HEADER = 'noindex, nofollow, noarchive';
const STATIC_ASSET_EXT_RE = /\.(?:png|jpg|jpeg|webp|svg|ico|css|js|txt|xml)$/i;

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    STATIC_ASSET_EXT_RE.test(pathname)
  ) {
    return NextResponse.next();
  }

  const rawHost =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    '';
  const host = rawHost.split(',')[0].trim().split(':')[0].toLowerCase();

  if (host === 'cinema.kurginian.pro' || host === 'cinema.localhost') {
    if (pathname === '/') {
      return NextResponse.redirect('https://kurginian.pro', 307);
    }

    if (
      pathname === '/weddings' ||
      pathname.startsWith('/weddings/') ||
      pathname === '/studio' ||
      pathname.startsWith('/studio/')
    ) {
      return NextResponse.redirect(
        new URL(`${pathname}${search}`, 'https://gallery.kurginian.pro'),
        307
      );
    }

    if (pathname === '/cinema' || pathname.startsWith('/cinema/')) {
      const response = NextResponse.next();
      response.headers.set('X-Robots-Tag', NOINDEX_HEADER);
      return response;
    }

    const trimmedPath = pathname.replace(/\/+$/, '');
    const segments = trimmedPath.split('/').filter(Boolean);
    if (segments.length === 1) {
      const rewriteUrl = new URL(`/cinema/${segments[0]}${search}`, request.url);
      const response = NextResponse.rewrite(rewriteUrl);
      response.headers.set('X-Robots-Tag', NOINDEX_HEADER);
      return response;
    }

    const fallbackResponse = NextResponse.next();
    fallbackResponse.headers.set('X-Robots-Tag', NOINDEX_HEADER);
    return fallbackResponse;
  }

  if (pathname === '/cinema' || pathname.startsWith('/cinema/')) {
    const response = NextResponse.next();
    response.headers.set('X-Robots-Tag', NOINDEX_HEADER);
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|api/|favicon\\.ico$|manifest\\.json$|sw\\.js$|robots\\.txt$|.*\\.(?:png|jpg|jpeg|webp|svg|ico|css|js|txt|xml)$).*)',
  ],
};
