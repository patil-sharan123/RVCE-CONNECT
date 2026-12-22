import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';

export default async function StudentDashboard() {
  const { profile } = await requireRole('student');
  if (!profile.profile_completed || !profile.department || !profile.graduation_year) redirect('/onboarding/student');
  return <main className="shell">
    <section className="page-head"><span className="eyebrow">STUDENT DASHBOARD</span><h1>Welcome, {profile.full_name.split(' ')[0]}.</h1><p>Find RVCE alumni, get career perspective, and keep your profile current.</p></section>
    <div className="stats">
      <div className="stat"><b>Alumni network</b><span>Search alumni by company, course, graduation year, domain, or job title.</span><p><Link href="/student/alumni-network" className="btn small">Search alumni</Link></p></div>
      <div className="stat"><b>Opportunities</b><span>See internships, events, and roles shared by your network.</span><p><Link href="/opportunities" className="btn light small">Browse opportunities</Link></p></div>
      <div className="stat"><b>Your profile</b><span>Keep your RVCE details up to date.</span><p><Link href="/student/profile" className="btn light small">Edit profile</Link></p></div>
    </div>
    <section className="request-shortcut"><div className="request-shortcut-icon" aria-hidden="true">↗</div><div><h2>Connection requests</h2><p>Review requests you’ve sent or received and manage your connections.</p></div><Link href="/requests" className="btn small">View connection requests <span aria-hidden="true">→</span></Link></section>
  </main>;
}
