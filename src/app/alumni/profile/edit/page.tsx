import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/profile-form';
import { requireRole } from '@/lib/auth';

export default async function AlumniProfileEdit() {
  const { profile } = await requireRole('alumni');
  if (!profile.profile_completed || !profile.department || !profile.graduation_year) redirect('/onboarding/alumni');
  return <main className="shell" style={{ maxWidth: 760, paddingBottom: 56 }}>
    <section className="page-head"><span className="eyebrow">ALUMNI PROFILE</span><h1>Your information.</h1><p>Update your academic and professional details at any time.</p></section>
    <ProfileForm role="alumni" />
  </main>;
}
