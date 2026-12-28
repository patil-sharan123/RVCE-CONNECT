import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/profile-form';
import { requireRole } from '@/lib/auth';

export default async function StudentProfile() {
  const { profile } = await requireRole('student');
  if (!profile.profile_completed || !profile.department || !profile.graduation_year) redirect('/onboarding/student');
  return <main className="shell" style={{ maxWidth: 760, paddingBottom: 56 }}>
    <section className="page-head"><span className="eyebrow">STUDENT PROFILE</span><h1>Your personal information.</h1><p>Update your academic details and profile photo.</p></section>
    <ProfileForm role="student" />
  </main>;
}
