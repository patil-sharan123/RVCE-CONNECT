import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth';

export default async function Dashboard() {
  const { profile } = await requireMember();
  const profileComplete = profile.profile_completed && profile.department && profile.graduation_year;
  if (profile.role === 'alumni') redirect(profileComplete ? '/alumni/dashboard' : '/onboarding/alumni');
  if (profile.role === 'student') redirect(profileComplete ? '/student/alumni-network' : '/onboarding/student');
  redirect('/admin/alumni');
}
