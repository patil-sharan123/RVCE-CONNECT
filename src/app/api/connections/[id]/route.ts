import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'CONNECTION_NOT_FOUND', 'Connection not found.', requestId);
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { error } = await result.member.db.rpc('withdraw_connection', { p_connection: id });
  if (error) {
    logApiError(requestId, '/api/connections/[id]', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(404, 'CONNECTION_NOT_FOUND', 'Connection not found.', requestId)
      : apiError(503, 'CONNECTION_UPDATE_FAILED', 'Unable to end this connection right now.', requestId);
  }
  return apiSuccess({ connection_id: id, status: 'ended' }, requestId);
}
