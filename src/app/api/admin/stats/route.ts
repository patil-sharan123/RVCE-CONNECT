import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const result = await getApiMember(requestId, ['admin']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.rpc('admin_stats');
  if (error) {
    logApiError(requestId, '/api/admin/stats', error);
    return apiError(503, 'ADMIN_STATS_UNAVAILABLE', 'Unable to load administrator statistics.', requestId);
  }
  return apiSuccess(Array.isArray(data) ? data[0] ?? null : data, requestId);
}
