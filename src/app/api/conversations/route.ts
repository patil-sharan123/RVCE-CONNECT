import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { conversationCreateSchema, conversationListSchema } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const query = request.nextUrl.searchParams;
  const parsed = conversationListSchema.safeParse({ page: query.get('page'), page_size: query.get('page_size') });
  if (!parsed.success) {
    return apiError(400, 'INVALID_PAGINATION', 'Check the pagination values and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.rpc('list_my_conversations', {
    p_page: parsed.data.page,
    p_page_size: parsed.data.page_size,
  });
  if (error) {
    logApiError(requestId, '/api/conversations', error);
    return apiError(503, 'CONVERSATIONS_UNAVAILABLE', 'Unable to load your conversations.', requestId);
  }
  const conversations = data ?? [];
  const total = Number(conversations[0]?.total_count ?? 0);
  return apiSuccess(conversations, requestId, 200, {
    page: parsed.data.page,
    pageSize: parsed.data.page_size,
    total,
    totalPages: Math.ceil(total / parsed.data.page_size),
  });
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid conversation participant.', requestId);
  }
  const parsed = conversationCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Choose a valid user.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.rpc('get_or_create_conversation', {
    p_other_user: parsed.data.user_id,
  });
  if (error) {
    logApiError(requestId, '/api/conversations', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(403, 'ACTIVE_CONNECTION_REQUIRED', 'Only connected members can start a conversation.', requestId)
      : apiError(503, 'CONVERSATION_CREATE_FAILED', 'Unable to start a conversation right now.', requestId);
  }
  return apiSuccess({ conversation_id: data }, requestId, 201);
}
