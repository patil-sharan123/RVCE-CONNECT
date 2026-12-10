import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';
import { opportunityListSchema } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const query = request.nextUrl.searchParams;
  const parsed = opportunityListSchema.safeParse({
    page: query.get('page'),
    page_size: query.get('page_size'),
    type: query.get('type'),
  });
  if (!parsed.success) {
    return apiError(400, 'INVALID_OPPORTUNITY_FILTER', 'Check the opportunity filters and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }

  try {
    const db = await createClient();
    let queryBuilder = db.from('opportunities')
      .select('id,title,opportunity_type,description,application_url,deadline,created_at,companies(name),profiles!opportunities_posted_by_fkey(full_name)', { count: 'exact' })
      .eq('status', 'published')
      .order('created_at', { ascending: false });
    if (parsed.data.type) queryBuilder = queryBuilder.eq('opportunity_type', parsed.data.type);
    const start = (parsed.data.page - 1) * parsed.data.page_size;
    const { data, error, count } = await queryBuilder.range(start, start + parsed.data.page_size - 1);
    if (error) {
      logApiError(requestId, '/api/opportunities', error);
      return apiError(503, 'OPPORTUNITIES_UNAVAILABLE', 'Unable to load opportunities right now.', requestId);
    }
    const total = count ?? 0;
    return apiSuccess(data ?? [], requestId, 200, {
      page: parsed.data.page,
      pageSize: parsed.data.page_size,
      total,
      totalPages: Math.ceil(total / parsed.data.page_size),
    });
  } catch (error) {
    logApiError(requestId, '/api/opportunities', error);
    return apiError(503, 'OPPORTUNITIES_UNAVAILABLE', 'Unable to load opportunities right now.', requestId);
  }
}
