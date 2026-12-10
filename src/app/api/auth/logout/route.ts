import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  try {
    const db = await createClient();
    const { error } = await db.auth.signOut();
    if (error) throw error;
    return apiSuccess({ signedOut: true }, requestId);
  } catch (error) {
    logApiError(requestId, '/api/auth/logout', error);
    return apiError(503, 'LOGOUT_FAILED', 'Unable to sign out. Try again.', requestId);
  }
}
