import { NextResponse, type NextRequest } from 'next/server';
import { SITE } from '@/lib/site';

/**
 * One address per page for search engines: send plain-HTTP visits to HTTPS on
 * the canonical domain.
 *
 * Only acts on Cloudflare's CF-Visitor header, which records the scheme the
 * visitor actually used. Other proxy headers (X-Forwarded-Proto) can describe
 * the Cloudflare-to-origin hop instead and would cause a redirect loop. The
 * target is the canonical site URL, not the Host header, which a proxy between
 * Cloudflare and the app may rewrite. Local development and direct requests
 * have no CF-Visitor and pass through.
 */
export function middleware(req: NextRequest) {
  const visitor = req.headers.get('cf-visitor');
  if (visitor && /"scheme"\s*:\s*"http"/.test(visitor)) {
    const { pathname, search } = req.nextUrl;
    return NextResponse.redirect(`${SITE.url}${pathname}${search}`, 301);
  }
  return NextResponse.next();
}

export const config = {
  // Pages only; static files and the image optimiser are served by Cloudflare's cache anyway.
  matcher: ['/((?!_next/static|_next/image|fonts/|favicon.ico|icon|apple-touch-icon|og-image).*)'],
};
