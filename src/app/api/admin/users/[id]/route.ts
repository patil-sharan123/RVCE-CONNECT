import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { adminUserStatusSchema } from '@/lib/validation';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'USER_NOT_FOUND', 'User account not found.', requestId);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid account status.', requestId);
  }
  const parsed = adminUserStatusSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Choose active or suspended.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['admin']);
  if (result.response) return result.response;
  const { error } = await result.member.db.rpc('admin_set_user_status', {
    p_user_id: id,
    p_status: parsed.data.status,
  });
  if (error) {
    logApiError(requestId, '/api/admin/users/[id]', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(409, 'USER_STATUS_CONFLICT', 'This account cannot be changed to that status.', requestId)
      : apiError(503, 'USER_STATUS_UPDATE_FAILED', 'Unable to update the account right now.', requestId);
  }
  return apiSuccess({ user_id: id, account_status: parsed.data.status }, requestId);
}
