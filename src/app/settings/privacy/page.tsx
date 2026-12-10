import { redirect } from 'next/navigation';
import { ProfileForm } from '@/components/profile-form';
import { requireRole } from '@/lib/auth';

export default async function PrivacySettings() {
  const { profile } = await requireRole('alumni');
  if (!profile.profile_completed || !profile.department || !profile.graduation_year) redirect('/onboarding/alumni');
  return <main className="shell" style={{ maxWidth: 760, paddingBottom: 56 }}>
    <section className="page-head"><span className="eyebrow">PRIVACY SETTINGS</span><h1>Choose what to share.</h1><p>Change these settings at any time. Email and phone stay hidden unless you enable them.</p></section>
    <ProfileForm role="alumni" focusPrivacy />
  </main>;
}
