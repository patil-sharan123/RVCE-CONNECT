import { createServerClient, CookieOptions } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

const requestIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const publicPaths = new Set([
  '/',
  '/about',
  '/api/auth/forgot-password',
  '/api/auth/logout',
  '/api/auth/signup',
  '/api/health',
  '/auth/callback',
  '/directory',
  '/forgot-password',
  '/login',
  '/opportunities',
  '/privacy',
  '/reset-password',
  '/signup',
  '/terms',
]);

export async function middleware(request: NextRequest) {
  const suppliedId = request.headers.get('x-request-id');
  const requestId = suppliedId && requestIdPattern.test(suppliedId)
    ? suppliedId
    : crypto.randomUUID();
  request.headers.set('x-request-id', requestId);
  request.headers.delete('x-rvce-auth-verified');
  request.headers.delete('x-rvce-auth-user-id');
  if (publicPaths.has(request.nextUrl.pathname)) {
    const response = NextResponse.next({ request });
    response.headers.set('x-request-id', requestId);
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cookiesToSet: { name: string; value: string; options: CookieOptions }[] = [];

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies: { name: string; value: string; options: CookieOptions }[]) {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          cookiesToSet.push(...cookies);
        },
      },
    });
    const { data: { user } } = await supabase.auth.getUser();
    request.headers.set('x-rvce-auth-verified', 'true');
    if (user) request.headers.set('x-rvce-auth-user-id', user.id);
  }

  const response = NextResponse.next({ request });
  cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  response.headers.set('x-request-id', requestId);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
