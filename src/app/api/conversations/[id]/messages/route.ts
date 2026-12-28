import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { messageCreateSchema, messageHistorySchema } from '@/lib/validation';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.', requestId);
  const query = request.nextUrl.searchParams;
  const parsed = messageHistorySchema.safeParse({ before: query.get('before'), page_size: query.get('page_size') });
  if (!parsed.success) {
    return apiError(400, 'INVALID_PAGINATION', 'Check the message history cursor and page size.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.rpc('list_conversation_messages', {
    p_conversation: id,
    p_before: parsed.data.before ?? null,
    p_page_size: parsed.data.page_size,
  });
  if (error) {
    logApiError(requestId, '/api/conversations/[id]/messages', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.', requestId)
      : apiError(503, 'MESSAGES_UNAVAILABLE', 'Unable to load this conversation.', requestId);
  }
  return apiSuccess(data ?? [], requestId, 200, { pageSize: parsed.data.page_size });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.', requestId);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid message.', requestId);
  }
  const parsed = messageCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Messages must be 1 to 4000 characters.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.rpc('send_message', {
    p_conversation: id,
    p_body: parsed.data.body,
  });
  if (error) {
    logApiError(requestId, '/api/conversations/[id]/messages', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(403, 'CONVERSATION_UNAVAILABLE', 'You can only message a connected member.', requestId)
      : apiError(503, 'MESSAGE_SEND_FAILED', 'Unable to send this message right now.', requestId);
  }
  const message = Array.isArray(data) ? data[0] : data;
  const { recipient_id: _recipientId, ...publicMessage } = message;
  return apiSuccess(publicMessage, requestId, 201);
}
