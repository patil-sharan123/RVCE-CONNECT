import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { adminOpportunityDecisionSchema } from '@/lib/validation';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'OPPORTUNITY_NOT_FOUND', 'Opportunity not found.', requestId);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid moderation decision.', requestId);
  }
  const parsed = adminOpportunityDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Choose publish or reject.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['admin']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.from('opportunities')
    .update({ status: parsed.data.decision })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id,status')
    .maybeSingle();
  if (error) {
    logApiError(requestId, '/api/admin/opportunities/[id]', error);
    return apiError(503, 'OPPORTUNITY_REVIEW_FAILED', 'Unable to update this opportunity.', requestId);
  }
  if (!data) return apiError(409, 'OPPORTUNITY_REVIEW_CONFLICT', 'This opportunity is no longer waiting for review.', requestId);
  return apiSuccess(data, requestId);
}
