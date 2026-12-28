import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return apiError(503, 'SERVICE_NOT_CONFIGURED', 'The database service is not configured.', requestId);
  }

  try {
    const db = await createClient();
    const { error } = await db.from('domains').select('id').limit(1);
    if (error) throw error;
    return apiSuccess({ status: 'ok', database: 'available' }, requestId);
  } catch (error) {
    logApiError(requestId, '/api/health', error);
    return apiError(503, 'DEPENDENCY_UNAVAILABLE', 'The database service is unavailable.', requestId);
  }
}
