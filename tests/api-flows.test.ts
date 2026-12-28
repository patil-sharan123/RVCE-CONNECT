import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  signUp: vi.fn(),
  getApiMember: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }));
vi.mock('@/lib/api-auth', () => ({ getApiMember: mocks.getApiMember }));

import { POST as signup } from '../src/app/api/auth/signup/route';
import { POST as createRequest } from '../src/app/api/requests/route';
import { POST as sendMessage } from '../src/app/api/conversations/[id]/messages/route';

const studentId = '00000000-0000-4000-8000-000000000001';
const alumniId = '00000000-0000-4000-8000-000000000002';
const conversationId = '00000000-0000-4000-8000-000000000003';

function post(path: string, payload: unknown) {
  return new NextRequest(new URL(path, 'http://localhost'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

describe('auth, request, and messaging API flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.COLLEGE_EMAIL_DOMAIN = 'rvce.edu.in';
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000';
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    mocks.createClient.mockResolvedValue({ auth: { signUp: mocks.signUp } });
    mocks.getApiMember.mockResolvedValue({
      member: {
        db: { rpc: mocks.rpc },
        user: { id: studentId },
        profile: { id: studentId, full_name: 'Student Example', role: 'student', account_status: 'active' },
      },
    });
    mocks.rpc.mockResolvedValue({ data: '00000000-0000-4000-8000-000000000004', error: null });
  });

  it('rejects a signup outside the allowed college domain before calling Supabase Auth', async () => {
    const response = await signup(post('/api/auth/signup', {
      full_name: 'Student Example',
      email: 'student@example.com',
      password: 'strong-password',
      role: 'student',
    }));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('COLLEGE_EMAIL_REQUIRED');
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it('creates an allowed signup without exposing the Supabase user or token', async () => {
    const response = await signup(post('/api/auth/signup', {
      full_name: 'Student Example',
      email: 'student@rvce.edu.in',
      password: 'strong-password',
      role: 'student',
    }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ data: { confirmationRequired: true } });
    expect(mocks.signUp).toHaveBeenCalledWith(expect.objectContaining({
      email: 'student@rvce.edu.in',
      options: { data: { full_name: 'Student Example', role: 'student' }, emailRedirectTo: expect.any(String) },
    }));
  });

  it('passes the alumni account type through to Supabase Auth at signup', async () => {
    const response = await signup(post('/api/auth/signup', {
      full_name: 'Alumni Example',
      email: 'alumni@rvce.edu.in',
      password: 'strong-password',
      role: 'alumni',
    }));
    expect(response.status).toBe(201);
    expect(mocks.signUp).toHaveBeenCalledWith(expect.objectContaining({
      options: { data: { full_name: 'Alumni Example', role: 'alumni' }, emailRedirectTo: expect.any(String) },
    }));
  });

  it('explains when Supabase rate-limits signup confirmation emails', async () => {
    mocks.signUp.mockResolvedValue({
      data: { session: null },
      error: { code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' },
    });

    const response = await signup(post('/api/auth/signup', {
      full_name: 'Alumni Example',
      email: 'alumni@rvce.edu.in',
      password: 'strong-password',
      role: 'alumni',
    }));

    expect(response.status).toBe(429);
    expect(await response.json()).toMatchObject({
      error: {
        code: 'SIGNUP_EMAIL_RATE_LIMITED',
        message: expect.stringContaining('Too many confirmation emails'),
      },
    });
  });

  it('explains when the SMTP provider rejects its credentials', async () => {
    mocks.signUp.mockResolvedValue({
      data: { session: null },
      error: { code: 'unexpected_failure', message: '535 "Authentication credentials invalid"' },
    });

    const response = await signup(post('/api/auth/signup', {
      full_name: 'Alumni Example',
      email: 'alumni@rvce.edu.in',
      password: 'strong-password',
      role: 'alumni',
    }));

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      error: {
        code: 'SIGNUP_EMAIL_PROVIDER_AUTH_FAILED',
        message: expect.stringContaining('valid Resend API key'),
      },
    });
  });

  it('creates a validated connection request through the service RPC', async () => {
    const response = await createRequest(post('/api/requests', {
      alumni_id: alumniId,
      type: 'mentorship',
      purpose: 'Career guidance',
      message: 'I would appreciate your advice on preparing for software interviews.',
    }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ data: { status: 'pending' } });
    expect(mocks.rpc).toHaveBeenCalledWith('create_connection_request', expect.objectContaining({
      p_alumni: alumniId,
      p_type: 'mentorship',
    }));
  });

  it('persists messages via REST and does not return the recipient identifier', async () => {
    mocks.rpc.mockResolvedValue({
      data: [{
        message_id: '00000000-0000-4000-8000-000000000005',
        conversation_id: conversationId,
        sender_id: studentId,
        body: 'Hello, thanks for connecting.',
        created_at: '2026-12-09T10:00:00.000Z',
        recipient_id: alumniId,
      }],
      error: null,
    });
    const response = await sendMessage(post(`/api/conversations/${conversationId}/messages`, {
      body: 'Hello, thanks for connecting.',
    }), { params: Promise.resolve({ id: conversationId }) });
    expect(response.status).toBe(201);
    const result = await response.json();
    expect(result.data).toHaveProperty('message_id');
    expect(result.data).not.toHaveProperty('recipient_id');
    expect(mocks.rpc).toHaveBeenCalledWith('send_message', {
      p_conversation: conversationId,
      p_body: 'Hello, thanks for connecting.',
    });
  });
});
