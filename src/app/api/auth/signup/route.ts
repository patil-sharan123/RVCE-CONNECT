import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';
import { signupSchema } from '@/lib/validation';
import { isAllowedCollegeEmail, normalizeCollegeDomain } from '@/lib/auth-policy';

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid sign-up form.', requestId);
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Check the sign-up details and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }

  const domain = normalizeCollegeDomain(process.env.COLLEGE_EMAIL_DOMAIN);
  if (!domain) {
    return apiError(503, 'SIGNUP_NOT_CONFIGURED', 'College sign-up is not configured.', requestId);
  }
  if (!isAllowedCollegeEmail(parsed.data.email, domain)) {
    return apiError(400, 'COLLEGE_EMAIL_REQUIRED', `Use your @${domain} email address.`, requestId, {
      email: [`Use your @${domain} email address.`],
    });
  }

  try {
    const db = await createClient();
    const { data, error } = await db.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.full_name, role: parsed.data.role },
        emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin}/auth/callback?next=/profile`,
      },
    });
    if (error) {
      logApiError(requestId, '/api/auth/signup', error);
      if (error.code === 'over_email_send_rate_limit') {
        return apiError(
          429,
          'SIGNUP_EMAIL_RATE_LIMITED',
          'Too many confirmation emails have been requested. Please wait before trying again, or contact the administrator to configure email delivery.',
          requestId,
        );
      }
      if (/535\b|authentication credentials invalid/i.test(error.message)) {
        return apiError(
          503,
          'SIGNUP_EMAIL_PROVIDER_AUTH_FAILED',
          'The confirmation email provider rejected its SMTP credentials. The project administrator must replace the SMTP password with a valid Resend API key before signup can continue.',
          requestId,
        );
      }
      return apiError(400, 'SIGNUP_FAILED', 'Unable to create the account. Check your details or try signing in.', requestId);
    }

    return apiSuccess({ confirmationRequired: !data.session }, requestId, 201);
  } catch (error) {
    logApiError(requestId, '/api/auth/signup', error);
    return apiError(503, 'AUTH_UNAVAILABLE', 'Sign-up is temporarily unavailable.', requestId);
  }
}
