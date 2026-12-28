import { notFound, redirect } from 'next/navigation';
import Image from 'next/image';
import { requireMember } from '@/lib/auth';
import { ConnectionForm } from '@/components/connection-form';
import { OpenChatButton } from '@/components/open-chat-button';
import { ReportProfileForm } from '@/components/report-profile-form';

type PublicProfile = {
  user_id: string;
  full_name: string;
  department: string | null;
  graduation_year: number | null;
  profile_photo_url: string | null;
  company_name: string | null;
  job_title: string | null;
  professional_domain: string | null;
  skills: string[] | null;
  bio: string | null;
  experience_years: number | null;
  linkedin_url: string | null;
  github_url: string | null;
  professional_email: string | null;
  phone_number: string | null;
  mentorship_available: boolean;
};

export async function AlumniProfileDetail({ alumniId }: { alumniId: string }) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(alumniId)) notFound();
  const { db, user, profile } = await requireMember();
  if (profile.role !== 'student' && !(profile.role === 'alumni' && user.id === alumniId)) notFound();
  if (profile.role === 'student' && (!profile.profile_completed || !profile.department || !profile.graduation_year)) redirect('/onboarding/student');
  const { data, error } = await db.rpc('search_alumni', {
    p_company: null,
    p_course: null,
    p_graduation_year: null,
    p_domain: null,
    p_job_title: null,
    p_page: 1,
    p_page_size: 1,
    p_user_id: alumniId,
  });
  if (error) return <main className="shell"><div className="empty card" role="alert">This alumni profile is temporarily unavailable. Please try again later.</div></main>;
  if (!data?.length) notFound();
  const person = data[0] as PublicProfile;
  const isOwner = person.user_id === user.id;
  const { data: recentRequests } = profile.role === 'student'
    ? await db.rpc('list_my_requests', { p_page: 1, p_page_size: 50, p_status: null })
    : { data: [] };
  const peerRequest = (recentRequests ?? []).find((item: { alumni_id: string }) => item.alumni_id === person.user_id);
  const activeConnection = peerRequest?.connection_status === 'active';
  const pendingRequest = peerRequest?.status === 'pending';

  return <main className="shell" style={{ maxWidth: 820, paddingBottom: 50 }}>
    <section className="page-head"><span className="eyebrow">{isOwner ? 'PUBLIC PROFILE PREVIEW' : 'VERIFIED RVCE ALUMNUS'}</span>
      <div className="detail-heading">
        {person.profile_photo_url ? <Image className="detail-photo" src={person.profile_photo_url} alt={`${person.full_name} profile`} width={76} height={76} unoptimized referrerPolicy="no-referrer" /> : null}
        <div><h1>{person.full_name}</h1><p>{[person.job_title, person.company_name, person.department].filter(Boolean).join(' · ') || 'RVCE Alumnus'}</p></div>
      </div>
    </section>
    <section className="card" style={{ marginBottom: 18 }}>
      <h2 style={{ font: '700 20px Manrope' }}>About</h2>
      <p style={{ lineHeight: 1.7, color: '#68766e' }}>{person.bio || 'A member of the RVCE alumni community.'}</p>
      <div className="alumni-pills">
        {person.department && <span className="pill">{person.department}</span>}
        {person.graduation_year && <span className="pill">Class of {person.graduation_year}</span>}
        {person.professional_domain && <span className="pill">{person.professional_domain}</span>}
        {person.experience_years != null && <span className="pill">{person.experience_years} years experience</span>}
        {person.skills?.map(skill => <span className="pill" key={skill}>{skill}</span>)}
        {person.mentorship_available && <span className="pill">Open to mentoring</span>}
      </div>
      <div className="contact-section">
        <h3>Professional links and contact</h3>
        <p>{person.linkedin_url ? <a href={person.linkedin_url} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a> : 'LinkedIn not publicly shared.'}</p>
        <p>{person.github_url ? <a href={person.github_url} target="_blank" rel="noopener noreferrer">GitHub ↗</a> : 'GitHub not publicly shared.'}</p>
        <p>{person.professional_email ? <><span>Email: </span><a href={`mailto:${person.professional_email}`}>{person.professional_email}</a></> : 'Email not publicly shared.'}</p>
        <p>{person.phone_number ? <><span>Phone: </span><a href={`tel:${person.phone_number}`}>{person.phone_number}</a></> : 'Phone number not publicly shared.'}</p>
      </div>
    </section>
    {!isOwner && profile.role === 'student' && (activeConnection ? <section className="card active-chat-card"><div><h2>You&apos;re connected</h2><p>Continue your conversation with {person.full_name}.</p></div><OpenChatButton userId={person.user_id}/></section> : pendingRequest ? <section className="card pending-chat-card"><h2>Request sent</h2><p>Your request to {person.full_name} is waiting for a response. Messaging will be available once it’s accepted.</p></section> : <ConnectionForm alumniId={person.user_id} mentorshipAvailable={person.mentorship_available} />)}
    {!isOwner && <ReportProfileForm targetId={person.user_id} />}
  </main>;
}
