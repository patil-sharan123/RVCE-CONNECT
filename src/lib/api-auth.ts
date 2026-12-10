import { NextResponse } from 'next/server';
import { apiError, logApiError } from '@/lib/api-response';
import { createClient } from '@/lib/supabase/server';
import { getVerifiedRequestUserId } from '@/lib/request-auth';

type ApiDatabase = Awaited<ReturnType<typeof createClient>>;
type ApiProfile = {
  id: string;
  full_name: string;
  role: 'student' | 'alumni' | 'admin';
  account_status: 'active' | 'suspended';
};

export type ApiMember = {
  db: ApiDatabase;
  user: { id: string };
  profile: ApiProfile;
};

type ApiMemberResult = { member: ApiMember; response?: never } | { member?: never; response: NextResponse };

export async function getApiMember(requestId: string, roles?: ApiProfile['role'][]): Promise<ApiMemberResult> {
  try {
    const db = await createClient();
    const verifiedUserId = await getVerifiedRequestUserId();
    let userId: string;
    if (verifiedUserId === undefined) {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError || !user) {
        return { response: apiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in to continue.', requestId) };
      }
      userId = user.id;
    } else if (verifiedUserId === null) {
      return { response: apiError(401, 'AUTHENTICATION_REQUIRED', 'Sign in to continue.', requestId) };
    } else {
      userId = verifiedUserId;
    }

    const { data: profile, error } = await db.from('profiles')
      .select('id,full_name,role,account_status')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    if (!profile) {
      return { response: apiError(403, 'MEMBER_PROFILE_REQUIRED', 'An active member account is required.', requestId) };
    }
    if (profile.account_status !== 'active') {
      return { response: apiError(403, 'ACCOUNT_INACTIVE', 'This account is not active.', requestId) };
    }
    if (roles && !roles.includes(profile.role)) {
      return { response: apiError(403, 'ROLE_NOT_ALLOWED', 'This account cannot perform that action.', requestId) };
    }
    return { member: { db, user: { id: userId }, profile } };
  } catch (error) {
    logApiError(requestId, 'api-auth', error);
    return { response: apiError(503, 'AUTH_UNAVAILABLE', 'Unable to verify your account right now.', requestId) };
  }
}
