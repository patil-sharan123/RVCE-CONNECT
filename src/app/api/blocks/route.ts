import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { blockUserSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid block request.', requestId);
  }
  const parsed = blockUserSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Choose a valid user to block.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { error } = await result.member.db.rpc('block_user', { p_user: parsed.data.user_id });
  if (error) {
    logApiError(requestId, '/api/blocks', error);
    return apiError(400, 'BLOCK_FAILED', 'Unable to block that user.', requestId);
  }
  return apiSuccess({ user_id: parsed.data.user_id, blocked: true }, requestId, 201);
}
