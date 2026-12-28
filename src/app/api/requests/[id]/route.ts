import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { requestDecisionSchema } from '@/lib/validation';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'REQUEST_NOT_FOUND', 'Request not found.', requestId);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid request decision.', requestId);
  }
  const parsed = requestDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Choose accept, decline, or withdraw.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { member } = result;
  const rpc = parsed.data.decision === 'withdraw' ? 'withdraw_connection_request' : 'respond_to_request';
  const args = parsed.data.decision === 'withdraw'
    ? { p_request: id }
    : { p_request: id, p_decision: parsed.data.decision };
  const { error } = await member.db.rpc(rpc, args);
  if (error) {
    logApiError(requestId, '/api/requests/[id]', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      ['P0001', '23505'].includes(String((error as { code?: unknown }).code));
    return businessConflict
      ? apiError(409, 'REQUEST_NOT_ACTIONABLE', 'This request is no longer available for that action.', requestId)
      : apiError(503, 'REQUEST_UPDATE_FAILED', 'Unable to update this request right now.', requestId);
  }
  return apiSuccess({ request_id: id, status: parsed.data.decision === 'withdraw' ? 'withdrawn' : parsed.data.decision }, requestId);
}
