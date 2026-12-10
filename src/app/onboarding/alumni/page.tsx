import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/profile-form';
import { requireRole } from '@/lib/auth';

export default async function AlumniOnboarding() {
  const { profile } = await requireRole('alumni');
  if (profile.profile_completed && profile.department && profile.graduation_year) redirect('/alumni/dashboard');
  return <main className="shell" style={{ maxWidth: 760, paddingBottom: 56 }}>
    <section className="page-head"><span className="eyebrow">ALUMNI ONBOARDING</span><h1>Build your RVCE profile.</h1><p>Academic details are required. Professional details are optional, and you can skip them now.</p></section>
    <ProfileForm role="alumni" onboarding />
  </main>;
}
