import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.', requestId);
  const result = await getApiMember(requestId, ['student', 'alumni', 'admin']);
  if (result.response) return result.response;
  const { data, error } = await result.member.db.from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', result.member.user.id)
    .select('id,read_at')
    .maybeSingle();
  if (error) {
    logApiError(requestId, '/api/notifications/[id]', error);
    return apiError(503, 'NOTIFICATION_UPDATE_FAILED', 'Unable to update this notification.', requestId);
  }
  if (!data) return apiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.', requestId);
  return apiSuccess(data, requestId);
}
