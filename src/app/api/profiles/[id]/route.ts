import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { member } = result;
  const { id } = await params;
  if (!uuidPattern.test(id)) return apiError(404, 'PROFILE_NOT_FOUND', 'Profile not found.', requestId);
  if (member.profile.role === 'alumni' && member.user.id !== id) {
    return apiError(403, 'PROFILE_ACCESS_DENIED', 'This profile is not available to your account.', requestId);
  }

  const { data, error } = await member.db.rpc('search_alumni', {
    p_company: null,
    p_course: null,
    p_graduation_year: null,
    p_domain: null,
    p_job_title: null,
    p_page: 1,
    p_page_size: 1,
    p_user_id: id,
  });
  if (error) {
    logApiError(requestId, '/api/profiles/[id]', error);
    return apiError(503, 'PROFILE_UNAVAILABLE', 'Unable to load this profile.', requestId);
  }
  if (!data?.length) return apiError(404, 'PROFILE_NOT_FOUND', 'Profile not found.', requestId);
  return apiSuccess({ profile: data[0] }, requestId);
}
