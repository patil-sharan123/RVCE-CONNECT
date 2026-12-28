import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';
import { emailSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid email address.', requestId);
  }
  const parsed = emailSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Enter a valid email address.', requestId,
      parsed.error.flatten().fieldErrors);
  }

  try {
    const db = await createClient();
    const { error } = await db.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin}/auth/callback?next=/reset-password`,
    });
    if (error) {
      logApiError(requestId, '/api/auth/forgot-password', error);
      return apiError(503, 'AUTH_UNAVAILABLE', 'Password recovery is temporarily unavailable.', requestId);
    }
    return apiSuccess({ message: 'If an account exists for that email, a reset link has been sent.' }, requestId);
  } catch (error) {
    logApiError(requestId, '/api/auth/forgot-password', error);
    return apiError(503, 'AUTH_UNAVAILABLE', 'Password recovery is temporarily unavailable.', requestId);
  }
}
