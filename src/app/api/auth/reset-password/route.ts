import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';
import { getVerifiedRequestUserId } from '@/lib/request-auth';
import { passwordResetSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const db = await createClient();
  const verifiedUserId = await getVerifiedRequestUserId();
  if (verifiedUserId === null) return apiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in using your password reset link.', requestId);
  if (verifiedUserId === undefined) {
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) return apiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in using your password reset link.', requestId);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid password.', requestId);
  }
  const parsed = passwordResetSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Password must be between 8 and 128 characters.', requestId,
      parsed.error.flatten().fieldErrors);
  }

  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error) {
    logApiError(requestId, '/api/auth/reset-password', error);
    return apiError(400, 'PASSWORD_UPDATE_FAILED', 'Unable to update the password. Request a new reset link.', requestId);
  }
  return apiSuccess({ message: 'Password updated successfully.' }, requestId);
}
