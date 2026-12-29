import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';
import { opportunityCreateSchema, opportunityListSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  try {
    const db = await createClient();
    const { data: { user }, error: authError } = await db.auth.getUser();
    if (authError || !user) {
      return apiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in before submitting an opportunity.', requestId);
    }

    const parsed = opportunityCreateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return apiError(400, 'VALIDATION_ERROR', 'Check the opportunity details.', requestId,
        parsed.error.flatten().fieldErrors);
    }

    const { data: profile } = await db.from('profiles')
      .select('role,verification_status,account_status')
      .eq('id', user.id)
      .maybeSingle();
    if (!profile || profile.account_status !== 'active' || profile.role !== 'alumni' || profile.verification_status !== 'approved') {
      return apiError(403, 'OPPORTUNITY_SUBMISSION_NOT_ALLOWED', 'Only approved alumni can submit opportunities.', requestId);
    }

    const { data, error } = await db.from('opportunities').insert({
      posted_by: user.id,
      title: parsed.data.title,
      opportunity_type: parsed.data.opportunity_type,
      description: parsed.data.description,
      application_url: parsed.data.application_url,
      deadline: parsed.data.deadline,
      status: 'pending',
    }).select('id,title,status').single();
    if (error) {
      logApiError(requestId, '/api/opportunities', error);
      return apiError(400, 'OPPORTUNITY_SUBMISSION_FAILED', 'Unable to submit this opportunity.', requestId);
    }
    return apiSuccess(data, requestId, 201);
  } catch (error) {
    logApiError(requestId, '/api/opportunities', error);
    return apiError(400, 'INVALID_REQUEST', 'Unable to submit this opportunity.', requestId);
  }
}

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
