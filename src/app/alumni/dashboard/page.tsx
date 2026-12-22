import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';

export default async function AlumniDashboard(){
  const {profile:p}=await requireRole('alumni');
  if(!p.profile_completed||!p.department||!p.graduation_year) redirect('/onboarding/alumni');
  return <main className="shell"><section className="page-head"><span className="eyebrow">ALUMNI DASHBOARD</span><h1>Welcome{p.full_name?`, ${p.full_name.split(' ')[0]}`:''}.</h1><p>{p.verification_status==='approved'?'Your profile is approved and can appear in the alumni directory.':'Your account is awaiting administrator verification. It will remain out of public search until approved.'}</p></section><div className="stats"><div className="stat"><b>View profile</b><span>See how students discover your professional profile.</span><p><Link className="btn small" href="/alumni/preview">Preview profile</Link></p></div><div className="stat"><b>Edit information</b><span>Update your academic and professional details.</span><p><Link className="btn light small" href="/alumni/profile/edit">Edit profile</Link></p></div><div className="stat"><b>Privacy settings</b><span>Choose whether your profile appears in directory search.</span><p><Link className="btn light small" href="/settings/privacy">Manage privacy</Link></p></div></div><section className="request-shortcut"><div className="request-shortcut-icon" aria-hidden="true">↗</div><div><h2>Connection requests</h2><p>Review student requests and manage your connections.</p></div><Link href="/requests" className="btn small">View connection requests <span aria-hidden="true">→</span></Link></section></main>
}
