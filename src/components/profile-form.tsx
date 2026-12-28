'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

type MemberRole = 'student' | 'alumni';
type ProfileValues = {
  full_name: string;
  department: string;
  graduation_year: string;
  profile_photo_url: string;
  directory_visible: boolean;
  student_skills: string;
  career_interests: string;
  short_intro: string;
  company_name: string;
  job_title: string;
  professional_domain: string;
  skills: string;
  experience_years: string;
  bio: string;
  linkedin_url: string;
  github_url: string;
  professional_email: string;
  phone_number: string;
  show_linkedin: boolean;
  show_github: boolean;
  show_email: boolean;
  show_phone: boolean;
  mentorship_available: boolean;
};

const courses = [
  'Computer Science and Engineering',
  'Information Science and Engineering',
  'Electronics and Communication Engineering',
  'Electrical and Electronics Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Chemical Engineering',
  'Biotechnology',
  'Industrial Engineering and Management',
  'Aerospace Engineering',
  'Telecommunication Engineering',
  'Computer Science and Engineering (AI & ML)',
  'Computer Science and Engineering (Data Science)',
];

const emptyValues: ProfileValues = {
  full_name: '', department: '', graduation_year: '', profile_photo_url: '', directory_visible: true,
  student_skills: '', career_interests: '', short_intro: '',
  company_name: '', job_title: '', professional_domain: '', skills: '', experience_years: '', bio: '',
  linkedin_url: '', github_url: '', professional_email: '', phone_number: '', show_linkedin: false,
  show_github: false, show_email: false, show_phone: false, mentorship_available: false,
};

export function ProfileForm({ role, onboarding = false, focusPrivacy = false }: {
  role: MemberRole;
  onboarding?: boolean;
  focusPrivacy?: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<ProfileValues>(emptyValues);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const years = useMemo(() => {
    const last = new Date().getFullYear() + 6;
    return Array.from({ length: last - 1959 }, (_, index) => String(last - index));
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/profile', { cache: 'no-store' }).then(async response => {
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message || 'Unable to load your profile.');
      if (!active) return;
      const profile = payload.data?.profile ?? {};
      const alumni = payload.data?.alumni ?? {};
      setValues({
        ...emptyValues,
        full_name: profile.full_name || '',
        department: profile.department || '',
        graduation_year: profile.graduation_year ? String(profile.graduation_year) : '',
        profile_photo_url: profile.profile_photo_url || '',
        directory_visible: profile.profile_visibility ?? true,
          student_skills: Array.isArray(profile.skills) ? profile.skills.join(', ') : '',
          career_interests: Array.isArray(profile.career_interests) ? profile.career_interests.join(', ') : '',
          short_intro: profile.bio || '',
        company_name: alumni.company_name || '',
        job_title: alumni.job_title || '',
        professional_domain: alumni.professional_domain || '',
        skills: Array.isArray(alumni.skills) ? alumni.skills.join(', ') : '',
        experience_years: alumni.experience_years == null ? '' : String(alumni.experience_years),
        bio: alumni.bio || '',
        linkedin_url: alumni.linkedin_url || '',
        github_url: alumni.github_url || '',
        professional_email: alumni.professional_email || '',
        phone_number: alumni.phone_number || '',
        show_linkedin: alumni.show_linkedin ?? false,
        show_github: alumni.show_github ?? false,
        show_email: alumni.show_email ?? false,
        show_phone: alumni.show_phone ?? false,
        mentorship_available: alumni.mentorship_available ?? false,
      });
    }).catch(error => {
      if (active) {
        const detail = error instanceof Error ? error.message : 'Unable to load your profile.';
        setLoadError(detail);
        setMessage(detail);
      }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function update<K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) {
    setValues(current => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setErrors({});
    try {
      let profilePhotoUrl = values.profile_photo_url;
      if (photoFile) {
        const upload = new FormData();
        upload.set('file', photoFile);
        const uploadResponse = await fetch('/api/profile/photo', { method: 'POST', body: upload });
        const uploadResult = await uploadResponse.json();
        if (!uploadResponse.ok) throw new Error(uploadResult.error?.message || 'Unable to upload your profile photo.');
        profilePhotoUrl = uploadResult.data.profile_photo_url;
        setValues(current => ({ ...current, profile_photo_url: profilePhotoUrl }));
        setPhotoFile(null);
      }
      const response = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...values,
          profile_photo_url: profilePhotoUrl,
          graduation_year: Number(values.graduation_year),
          experience_years: values.experience_years === '' ? null : Number(values.experience_years),
          student_skills: values.student_skills.split(',').map(skill => skill.trim()).filter(Boolean),
          career_interests: values.career_interests.split(',').map(interest => interest.trim()).filter(Boolean),
          skills: values.skills.split(',').map(skill => skill.trim()).filter(Boolean),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setErrors(result.error?.fieldErrors ?? {});
        throw new Error(result.error?.message || 'Unable to save your profile.');
      }
      setMessage('Profile saved successfully.');
      if (onboarding) {
        router.replace(result.data.nextPath);
        router.refresh();
      } else {
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to save your profile.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="card" role="status" style={{ padding: 24 }}>Loading your profile…</div>;
  if (loadError) return <div className="card" role="alert" style={{ padding: 24 }}><p>{loadError}</p><button type="button" className="btn light" onClick={() => window.location.reload()}>Reload profile</button></div>;

  const fieldErrorList = Object.entries(errors).flatMap(([field, issues]) =>
    (Array.isArray(issues) ? issues : []).map(issue => `${field.replaceAll('_', ' ')}: ${issue}`),
  );
  const privacyOnly = focusPrivacy;

  return <form className="card" onSubmit={save} style={{ display: 'grid', gap: 17, padding: 24 }}>
    {!privacyOnly && <>
      <div>
        <h2 style={{ margin: '0 0 5px', font: '700 20px Manrope' }}>Personal information</h2>
        <p style={{ margin: 0, color: '#75837a', fontSize: 13 }}>Full name, course, and graduation year are required. Professional details are optional.</p>
      </div>
      <label>Full name
        <input className="field" autoComplete="name" required maxLength={120} value={values.full_name} onChange={event => update('full_name', event.target.value)} style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Course or department
        <input className="field" list="rvce-courses" required maxLength={120} value={values.department} onChange={event => update('department', event.target.value)} placeholder="Choose a course or enter your department" style={{ display: 'block', width: '100%', marginTop: 6 }} />
        <datalist id="rvce-courses">{courses.map(course => <option key={course} value={course} />)}</datalist>
      </label>
      <label>Graduation year
        <select className="field" required value={values.graduation_year} onChange={event => update('graduation_year', event.target.value)} style={{ display: 'block', width: '100%', marginTop: 6 }}>
          <option value="">Select year</option>{years.map(year => <option key={year} value={year}>{year}</option>)}
        </select>
      </label>
      <label>Profile photo URL <span style={{ color: '#75837a' }}>(optional, HTTPS)</span>
        <input className="field" type="url" inputMode="url" value={values.profile_photo_url} onChange={event => { setPhotoFile(null); update('profile_photo_url', event.target.value); }} placeholder="https://…" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Upload a photo <span style={{ color: '#75837a' }}>(JPEG, PNG, or WebP; up to 3 MB)</span>
        <input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setPhotoFile(event.target.files?.[0] ?? null)} style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      {role === 'student' && <>
        <label>Skills <span style={{ color: '#75837a' }}>(optional, comma separated)</span>
          <input className="field" value={values.student_skills} onChange={event => update('student_skills', event.target.value)} placeholder="e.g. Java, UX research, Python" style={{ display: 'block', width: '100%', marginTop: 6 }} />
        </label>
        <label>Career interests <span style={{ color: '#75837a' }}>(optional, comma separated)</span>
          <input className="field" value={values.career_interests} onChange={event => update('career_interests', event.target.value)} placeholder="e.g. Product, Data Science, Embedded Systems" style={{ display: 'block', width: '100%', marginTop: 6 }} />
        </label>
        <label>Short introduction <span style={{ color: '#75837a' }}>(optional)</span>
          <textarea className="field" maxLength={1000} rows={3} value={values.short_intro} onChange={event => update('short_intro', event.target.value)} placeholder="A little about your interests and goals." style={{ display: 'block', width: '100%', marginTop: 6 }} />
        </label>
      </>}
    </>}

    {role === 'alumni' && !privacyOnly && <>
      <hr style={{ width: '100%', border: 0, borderTop: '1px solid #e7ebe5' }} />
      <div>
        <h2 style={{ margin: '0 0 5px', font: '700 20px Manrope' }}>Professional details</h2>
        <p style={{ margin: 0, color: '#75837a', fontSize: 13 }}>Every field in this section is optional. You can add or update details later.</p>
      </div>
      <label>Current company
        <input className="field" maxLength={120} value={values.company_name} onChange={event => update('company_name', event.target.value)} placeholder="e.g. Google" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Current job title
        <input className="field" maxLength={120} value={values.job_title} onChange={event => update('job_title', event.target.value)} placeholder="e.g. Software Engineer" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Professional domain
        <input className="field" maxLength={100} value={values.professional_domain} onChange={event => update('professional_domain', event.target.value)} placeholder="e.g. Software Engineering" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Skills <span style={{ color: '#75837a' }}>(comma separated)</span>
        <input className="field" value={values.skills} onChange={event => update('skills', event.target.value)} placeholder="e.g. Python, Product Design, Data Analysis" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Years of experience
        <input className="field" type="number" min="0" max="70" value={values.experience_years} onChange={event => update('experience_years', event.target.value)} style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Professional biography
        <textarea className="field" maxLength={2000} rows={4} value={values.bio} onChange={event => update('bio', event.target.value)} placeholder="Share a short introduction or areas where you can help students." style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>LinkedIn URL
        <input className="field" type="url" inputMode="url" value={values.linkedin_url} onChange={event => {
          const firstLink = !values.linkedin_url && Boolean(event.target.value);
          setValues(current => ({ ...current, linkedin_url: event.target.value, show_linkedin: firstLink ? true : current.show_linkedin }));
        }} placeholder="https://www.linkedin.com/in/…" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>GitHub URL
        <input className="field" type="url" inputMode="url" value={values.github_url} onChange={event => {
          const firstLink = !values.github_url && Boolean(event.target.value);
          setValues(current => ({ ...current, github_url: event.target.value, show_github: firstLink ? true : current.show_github }));
        }} placeholder="https://github.com/…" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Professional email
        <input className="field" type="email" autoComplete="email" value={values.professional_email} onChange={event => update('professional_email', event.target.value)} placeholder="name@example.com" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label>Phone number
        <input className="field" type="tel" autoComplete="tel" value={values.phone_number} onChange={event => update('phone_number', event.target.value)} placeholder="+91…" style={{ display: 'block', width: '100%', marginTop: 6 }} />
      </label>
      <label className="profile-check"><input type="checkbox" checked={values.mentorship_available} onChange={event => update('mentorship_available', event.target.checked)} /> Available for mentorship requests</label>
    </>}

    {role === 'alumni' && <>
      {!privacyOnly && <hr style={{ width: '100%', border: 0, borderTop: '1px solid #e7ebe5' }} />}
      <div>
        <h2 style={{ margin: '0 0 5px', font: '700 20px Manrope' }}>{privacyOnly ? 'Contact and directory visibility' : 'Privacy settings'}</h2>
        <p style={{ margin: 0, color: '#75837a', fontSize: 13 }}>Contact details are hidden by default. Change visibility at any time.</p>
      </div>
      <label className="profile-check"><input type="checkbox" checked={values.directory_visible} onChange={event => update('directory_visible', event.target.checked)} /> Show my profile in alumni search</label>
      <label className="profile-check"><input type="checkbox" checked={values.show_linkedin} disabled={!values.linkedin_url} onChange={event => update('show_linkedin', event.target.checked)} /> Show my LinkedIn link publicly</label>
      <label className="profile-check"><input type="checkbox" checked={values.show_github} disabled={!values.github_url} onChange={event => update('show_github', event.target.checked)} /> Show my GitHub link publicly</label>
      <label className="profile-check"><input type="checkbox" checked={values.show_email} disabled={!values.professional_email} onChange={event => update('show_email', event.target.checked)} /> Show my professional email publicly</label>
      <label className="profile-check"><input type="checkbox" checked={values.show_phone} disabled={!values.phone_number} onChange={event => update('show_phone', event.target.checked)} /> Show my phone number publicly</label>
    </>}

    {fieldErrorList.length > 0 && <ul role="alert" style={{ margin: 0, paddingLeft: 20, color: '#a3332b', fontSize: 13 }}>{fieldErrorList.map((error, index) => <li key={`${error}-${index}`}>{error}</li>)}</ul>}
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <button className="btn" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
      {message && <span role="status" style={{ color: message.includes('successfully') ? '#315d3d' : '#a3332b', fontSize: 13 }}>{message}</span>}
    </div>
  </form>;
}
