import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { reportSubmitSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid report.', requestId);
  }
  const parsed = reportSubmitSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Check the report details and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.rpc('submit_report', {
    p_reason: parsed.data.reason,
    p_target_user_id: parsed.data.target_user_id ?? null,
    p_opportunity_id: parsed.data.opportunity_id ?? null,
    p_message_id: parsed.data.message_id ?? null,
  });
  if (error) {
    logApiError(requestId, '/api/reports', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(400, 'REPORT_REJECTED', 'The selected report subject is unavailable.', requestId)
      : apiError(503, 'REPORT_SUBMIT_FAILED', 'Unable to submit this report right now.', requestId);
  }
  return apiSuccess({ report_id: data, status: 'open' }, requestId, 201);
}
