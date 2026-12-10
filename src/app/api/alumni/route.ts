import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { alumniSearchSchema } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const query = request.nextUrl.searchParams;
  const parsed = alumniSearchSchema.safeParse({
    company: query.get('company'),
    course: query.get('course'),
    graduation_year: query.get('graduation_year'),
    domain: query.get('domain'),
    job_title: query.get('job_title'),
    skill: query.get('skill'),
    page: query.get('page'),
    page_size: query.get('page_size'),
    sort: query.get('sort'),
  });
  if (!parsed.success) {
    return apiError(400, 'INVALID_SEARCH', 'Check the directory filters and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }

  const result = await getApiMember(requestId, ['student']);
  if (result.response) return result.response;
  const { member } = result;
  const filters = parsed.data;
  const { data, error } = await member.db.rpc('search_alumni', {
    p_company: filters.company || null,
    p_course: filters.course || null,
    p_graduation_year: filters.graduation_year ?? null,
    p_domain: filters.domain || null,
    p_job_title: filters.job_title || null,
    p_page: filters.page,
    p_page_size: filters.page_size,
    p_user_id: null,
    p_skill: filters.skill || null,
    p_sort: filters.sort,
  });
  if (error) {
    logApiError(requestId, '/api/alumni', error);
    return apiError(503, 'DIRECTORY_UNAVAILABLE', 'The alumni directory is temporarily unavailable.', requestId);
  }

  const people = data ?? [];
  const total = Number(people[0]?.total_count ?? 0);
  return apiSuccess(people, requestId, 200, {
    page: filters.page,
    pageSize: filters.page_size,
    total,
    totalPages: Math.ceil(total / filters.page_size),
  });
}
