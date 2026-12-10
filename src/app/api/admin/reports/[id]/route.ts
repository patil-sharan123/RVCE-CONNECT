import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { adminReportDecisionSchema } from '@/lib/validation';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'REPORT_NOT_FOUND', 'Report not found.', requestId);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid report decision.', requestId);
  }
  const parsed = adminReportDecisionSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Choose reviewed or dismissed.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['admin']);
  if (result.response) return result.response;
  const { error } = await result.member.db.rpc('admin_set_report_status', {
    p_report_id: id,
    p_status: parsed.data.status,
  });
  if (error) {
    logApiError(requestId, '/api/admin/reports/[id]', error);
    const businessConflict = typeof error === 'object' && error !== null &&
      String((error as { code?: unknown }).code) === 'P0001';
    return businessConflict
      ? apiError(409, 'REPORT_NOT_ACTIONABLE', 'This report is no longer available for review.', requestId)
      : apiError(503, 'REPORT_REVIEW_FAILED', 'Unable to update the report right now.', requestId);
  }
  return apiSuccess({ report_id: id, status: parsed.data.status }, requestId);
}
