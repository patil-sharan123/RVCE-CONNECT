import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { connectionCreateSchema, requestListSchema } from '@/lib/validation';

function isBusinessConflict(error: unknown) {
  return typeof error === 'object' && error !== null &&
    ['P0001', '23505'].includes(String((error as { code?: unknown }).code));
}

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const query = request.nextUrl.searchParams;
  const parsed = requestListSchema.safeParse({
    page: query.get('page'),
    page_size: query.get('page_size'),
    status: query.get('status'),
  });
  if (!parsed.success) {
    return apiError(400, 'INVALID_REQUEST_FILTER', 'Check the request filters and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { member } = result;
  const filters = parsed.data;
  const { data, error } = await member.db.rpc('list_my_requests', {
    p_page: filters.page,
    p_page_size: filters.page_size,
    p_status: filters.status ?? null,
  });
  if (error) {
    logApiError(requestId, '/api/requests', error);
    return apiError(503, 'REQUESTS_UNAVAILABLE', 'Unable to load your requests.', requestId);
  }
  const requests = data ?? [];
  const total = Number(requests[0]?.total_count ?? 0);
  return apiSuccess(requests, requestId, 200, {
    page: filters.page,
    pageSize: filters.page_size,
    total,
    totalPages: Math.ceil(total / filters.page_size),
  });
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid connection request.', requestId);
  }
  const parsed = connectionCreateSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Check the request details and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }
  const result = await getApiMember(requestId, ['student']);
  if (result.response) return result.response;
  const { member } = result;
  const { data: requestIdValue, error } = await member.db.rpc('create_connection_request', {
    p_alumni: parsed.data.alumni_id,
    p_type: parsed.data.type,
    purpose: parsed.data.purpose,
    message: parsed.data.message,
  });
  if (error) {
    logApiError(requestId, '/api/requests', error);
    return isBusinessConflict(error)
      ? apiError(409, 'REQUEST_CONFLICT', 'The user is unavailable or a request already exists.', requestId)
      : apiError(503, 'REQUEST_CREATE_FAILED', 'Unable to send the request right now.', requestId);
  }
  return apiSuccess({ request_id: requestIdValue, status: 'pending' }, requestId, 201);
}
