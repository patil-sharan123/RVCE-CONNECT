import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/profile-form';
import { requireRole } from '@/lib/auth';

export default async function StudentOnboarding() {
  const { profile } = await requireRole('student');
  if (profile.profile_completed && profile.department && profile.graduation_year) redirect('/student/alumni-network');
  return <main className="shell" style={{ maxWidth: 760, paddingBottom: 56 }}>
    <section className="page-head"><span className="eyebrow">STUDENT ONBOARDING</span><h1>Tell us about yourself.</h1><p>Complete the required academic details to start searching the alumni network.</p></section>
    <ProfileForm role="student" onboarding />
  </main>;
}
