import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
}));

vi.mock('@supabase/ssr', () => ({ createServerClient: mocks.createServerClient }));

import { middleware } from '../src/middleware';

describe('session middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://supabase.example';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
    mocks.createServerClient.mockImplementation((_url, _key, options) => ({
      auth: {
        getUser: async () => {
          options.cookies.setAll([{ name: 'session', value: 'refreshed', options: { path: '/' } }]);
          return { data: { user: { id: '00000000-0000-4000-8000-000000000001' } } };
        },
      },
    }));
  });

  it('forwards only the middleware-verified user and preserves refreshed cookies', async () => {
    const request = new NextRequest('http://localhost/student/alumni-network', {
      headers: {
        'x-rvce-auth-verified': 'true',
        'x-rvce-auth-user-id': '00000000-0000-4000-8000-000000000099',
      },
    });

    const response = await middleware(request);

    expect(response.headers.get('x-middleware-request-x-rvce-auth-verified')).toBe('true');
    expect(response.headers.get('x-middleware-request-x-rvce-auth-user-id')).toBe('00000000-0000-4000-8000-000000000001');
    expect(response.cookies.get('session')?.value).toBe('refreshed');
  });

  it('skips remote session validation on public pages', async () => {
    const response = await middleware(new NextRequest('http://localhost/about'));

    expect(mocks.createServerClient).not.toHaveBeenCalled();
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/i);
  });
});
