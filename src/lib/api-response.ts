import { NextResponse } from 'next/server';

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    fieldErrors?: Record<string, string[] | undefined>;
  };
  requestId: string;
};

export function apiSuccess<T>(data: T, requestId: string, status = 200, meta?: Record<string, unknown>) {
  return NextResponse.json({ data, ...(meta ? { meta } : {}), requestId }, {
    status,
    headers: { 'x-request-id': requestId },
  });
}

export function apiError(
  status: number,
  code: string,
  message: string,
  requestId: string,
  fieldErrors?: Record<string, string[] | undefined>,
) {
  const error: ApiErrorBody['error'] = { code, message };
  if (fieldErrors) error.fieldErrors = fieldErrors;
  return NextResponse.json({ error, requestId }, {
    status,
    headers: { 'x-request-id': requestId },
  });
}

export function logApiError(requestId: string, route: string, error: unknown) {
  const details = typeof error === 'object' && error !== null
    ? error as { name?: unknown; code?: unknown }
    : null;
  console.error(JSON.stringify({
    level: 'error',
    requestId,
    route,
    errorType: error instanceof Error
      ? error.name
      : typeof details?.name === 'string' ? details.name : 'UnknownError',
    ...(typeof details?.code === 'string' ? { errorCode: details.code } : {}),
  }));
}
