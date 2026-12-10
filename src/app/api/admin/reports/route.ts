import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { conversationListSchema } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const query = request.nextUrl.searchParams;
  const parsed = conversationListSchema.safeParse({ page: query.get('page'), page_size: query.get('page_size') });
  if (!parsed.success) {
    return apiError(400, 'INVALID_PAGINATION', 'Check the pagination values and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['admin']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.rpc('admin_reports_queue', {
    p_page: parsed.data.page,
    p_page_size: parsed.data.page_size,
  });
  if (error) {
    logApiError(requestId, '/api/admin/reports', error);
    return apiError(503, 'REPORT_QUEUE_UNAVAILABLE', 'Unable to load the report review queue.', requestId);
  }
  const reports = data ?? [];
  const total = Number(reports[0]?.total_count ?? 0);
  return apiSuccess(reports, requestId, 200, {
    page: parsed.data.page,
    pageSize: parsed.data.page_size,
    total,
    totalPages: Math.ceil(total / parsed.data.page_size),
  });
}
