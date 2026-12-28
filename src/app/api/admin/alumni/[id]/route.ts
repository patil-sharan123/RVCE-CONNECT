import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { adminAlumniDecisionSchema } from '@/lib/validation';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'ALUMNI_NOT_FOUND', 'Alumni account not found.', requestId);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid review decision.', requestId);
  }
  const parsed = adminAlumniDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Choose approve or reject.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['admin']);
  if (result.response) return result.response;
  const { error } = await result.member.db.rpc('admin_review_alumni', {
    p_user_id: id,
    p_decision: parsed.data.decision,
  });
  if (error) {
    logApiError(requestId, '/api/admin/alumni/[id]', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(409, 'ALUMNI_REVIEW_CONFLICT', 'This alumni account is not available for review.', requestId)
      : apiError(503, 'ALUMNI_REVIEW_FAILED', 'Unable to update alumni verification.', requestId);
  }
  return apiSuccess({ user_id: id, verification_status: parsed.data.decision }, requestId);
}
