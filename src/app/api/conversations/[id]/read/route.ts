import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.', requestId);
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { error } = await result.member.db.rpc('mark_conversation_read', { p_conversation: id });
  if (error) {
    logApiError(requestId, '/api/conversations/[id]/read', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.', requestId)
      : apiError(503, 'READ_STATE_UPDATE_FAILED', 'Unable to update message read state.', requestId);
  }
  return apiSuccess({ conversation_id: id, read: true }, requestId);
}
