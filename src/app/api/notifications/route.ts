import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { notificationListSchema } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const query = request.nextUrl.searchParams;
  const parsed = notificationListSchema.safeParse({
    page: query.get('page'),
    page_size: query.get('page_size'),
  });
  if (!parsed.success) {
    return apiError(400, 'INVALID_PAGINATION', 'Check the pagination values and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni', 'admin']);
  if (result.response) return result.response;
  const start = (parsed.data.page - 1) * parsed.data.page_size;
  const { data, error, count } = await result.member.db.from('notifications')
    .select('id,kind,title,body,read_at,created_at,related_request', { count: 'exact' })
    .eq('user_id', result.member.user.id)
    .order('created_at', { ascending: false })
    .range(start, start + parsed.data.page_size - 1);
  if (error) {
    logApiError(requestId, '/api/notifications', error);
    return apiError(503, 'NOTIFICATIONS_UNAVAILABLE', 'Unable to load your notifications.', requestId);
  }
  const total = count ?? 0;
  return apiSuccess(data ?? [], requestId, 200, {
    page: parsed.data.page,
    pageSize: parsed.data.page_size,
    total,
    totalPages: Math.ceil(total / parsed.data.page_size),
  });
}
