import { NextRequest } from 'next/server';
import { apiError, apiSuccess, logApiError } from '@/lib/api-response';
import { getApiMember } from '@/lib/api-auth';
import { profileSchema } from '@/lib/validation';

export async function GET(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { member } = result;

  const { data: profile, error } = await member.db.from('profiles')
    .select('full_name,role,department,graduation_year,profile_photo_url,profile_completed,profile_visibility,account_status,skills,career_interests,bio')
    .eq('id', member.user.id)
    .maybeSingle();
  if (error) {
    logApiError(requestId, '/api/profile', error);
    return apiError(503, 'PROFILE_UNAVAILABLE', 'Unable to load your profile.', requestId);
  }
  if (!profile) return apiError(404, 'PROFILE_NOT_FOUND', 'Profile not found.', requestId);

  let alumni = null;
  if (profile.role === 'alumni') {
    const { data, error: alumniError } = await member.db.rpc('get_my_alumni_details');
    if (alumniError) {
      logApiError(requestId, '/api/profile', alumniError);
      return apiError(503, 'PROFILE_UNAVAILABLE', 'Unable to load your profile.', requestId);
    }
    alumni = data?.[0] ?? null;
  }
  return apiSuccess({ profile, alumni }, requestId);
}

export async function POST(request: NextRequest) {
  const requestId = request.headers.get('x-request-id') || crypto.randomUUID();
  const result = await getApiMember(requestId, ['student', 'alumni']);
  if (result.response) return result.response;
  const { member } = result;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_JSON', 'Send a valid profile form.', requestId);
  }
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, 'VALIDATION_ERROR', 'Check the profile fields and try again.', requestId,
      parsed.error.flatten().fieldErrors);
  }

  const values = parsed.data;
  const { error } = await member.db.rpc('save_my_profile', {
    p_full_name: values.full_name,
    p_department: values.department,
    p_graduation_year: values.graduation_year,
    p_profile_photo_url: values.profile_photo_url,
    p_directory_visible: values.directory_visible,
    p_student_skills: values.student_skills,
    p_career_interests: values.career_interests,
    p_profile_bio: values.short_intro,
    p_company_name: values.company_name,
    p_job_title: values.job_title,
    p_professional_domain: values.professional_domain,
    p_skills: values.skills,
    p_experience_years: values.experience_years,
    p_bio: values.bio,
    p_linkedin_url: values.linkedin_url,
    p_github_url: values.github_url,
    p_professional_email: values.professional_email,
    p_phone_number: values.phone_number,
    p_show_linkedin: values.show_linkedin,
    p_show_github: values.show_github,
    p_show_email: values.show_email,
    p_show_phone: values.show_phone,
    p_mentorship_available: values.mentorship_available,
  });
  if (error) {
    logApiError(requestId, '/api/profile', error);
    return apiError(400, 'PROFILE_SAVE_FAILED', 'Unable to save the profile. Check the supplied values.', requestId);
  }

  return apiSuccess({
    success: true,
    nextPath: member.profile.role === 'alumni' ? '/alumni/dashboard' : '/student/alumni-network',
  }, requestId);
}
