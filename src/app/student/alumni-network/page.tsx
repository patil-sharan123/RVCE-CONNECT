import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth';

type SearchResult = {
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
  total_count: number;
};

type Params = Record<string, string | string[] | undefined>;
const value = (params: Params, key: string) => Array.isArray(params[key]) ? params[key]?.[0] ?? '' : params[key] ?? '';
const searchText = (params: Params, key: string) => value(params, key).trim().slice(0, 120);

export default async function StudentAlumniNetwork({ searchParams }: { searchParams: Promise<Params> }) {
  const { db, profile } = await requireRole('student');
  if (!profile.profile_completed || !profile.department || !profile.graduation_year) {
    redirect('/onboarding/student');
  }
  const params = await searchParams;
  const company = searchText(params, 'company');
  const course = searchText(params, 'course');
  const domain = searchText(params, 'domain');
  const jobTitle = searchText(params, 'job_title');
  const skill = searchText(params, 'skill');
  const requestedSort = value(params, 'sort');
  const sort = ['name_asc', 'name_desc', 'year_desc'].includes(requestedSort) ? requestedSort : 'name_asc';
  const graduationYearText = value(params, 'graduation_year');
  const graduationYear = /^\d{4}$/.test(graduationYearText) ? Number(graduationYearText) : null;
  const pageText = value(params, 'page');
  const page = Math.max(1, Math.min(100000, Number.parseInt(pageText, 10) || 1));

  const { data, error } = await db.rpc('search_alumni', {
    p_company: company || null,
    p_course: course || null,
    p_graduation_year: graduationYear,
    p_domain: domain || null,
    p_job_title: jobTitle || null,
    p_page: page,
    p_page_size: 12,
    p_user_id: null,
    p_skill: skill || null,
    p_sort: sort,
  });
  const people = (data ?? []) as SearchResult[];
  const count = Number(people[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(count / 12));
  const filterValues = { company, course, domain, job_title: jobTitle, graduation_year: graduationYearText, skill, sort };
  const pageHref = (nextPage: number) => {
    const query = new URLSearchParams();
    Object.entries(filterValues).forEach(([key, current]) => { if (current) query.set(key, current); });
    query.set('page', String(nextPage));
    return `/student/alumni-network?${query.toString()}`;
  };

  return <main className="shell">
    <section className="page-head"><span className="eyebrow">RVCE ALUMNI NETWORK</span><h1>Find alumni who’ve been there.</h1><p>Search by company or branch, then refine by graduation year, domain, and role.</p></section>
    <form className="network-search card" action="/student/alumni-network" method="get">
      <label>Company name
        <input className="field" name="company" defaultValue={company} placeholder="e.g. Google" />
      </label>
      <label>Branch or department
        <input className="field" name="course" defaultValue={course} placeholder="e.g. Computer Science and Engineering" />
      </label>
      <label>Graduation year
        <input className="field" name="graduation_year" type="number" min="1960" max="2100" defaultValue={graduationYearText} placeholder="Any year" />
      </label>
      <label>Professional domain
        <input className="field" name="domain" defaultValue={domain} placeholder="e.g. Data Science" />
      </label>
      <label>Job title
        <input className="field" name="job_title" defaultValue={jobTitle} placeholder="e.g. Product Manager" />
      </label>
      <label>Skill
        <input className="field" name="skill" defaultValue={skill} placeholder="e.g. Python" />
      </label>
      <label>Sort results
        <select className="field" name="sort" defaultValue={sort}>
          <option value="name_asc">Name A–Z</option>
          <option value="name_desc">Name Z–A</option>
          <option value="year_desc">Newest graduating class</option>
        </select>
      </label>
      <div className="search-actions"><button className="btn" type="submit">Search alumni</button><Link href="/student/alumni-network" className="btn light">Clear filters</Link></div>
    </form>

    {error ? <div className="empty card" role="alert">The alumni directory is temporarily unavailable. Please try again later.</div> : people.length === 0 ?
      <div className="empty card"><h2>No matching alumni found</h2><p>Try a different filter. Only completed, approved alumni profiles with directory visibility enabled appear here; there may not be any yet.</p></div> : <>
        <div className="results-heading"><p>{count} {count === 1 ? 'alumnus' : 'alumni'} found</p><span>Page {page} of {pages}</span></div>
        <div className="network-results">
          {people.map(person => <article className="card alumni-card" key={person.user_id}>
            <div className="alumni-card-heading">
              {person.profile_photo_url ? <Image className="alumni-photo" src={person.profile_photo_url} alt={`${person.full_name} profile`} width={54} height={54} unoptimized referrerPolicy="no-referrer" /> : <div className="avatar alumni-photo-placeholder" aria-hidden="true">{person.full_name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</div>}
              <div><h2>{person.full_name}</h2><p>{person.job_title || 'RVCE Alumnus'}{person.company_name ? ` · ${person.company_name}` : ''}</p></div>
            </div>
            <div className="alumni-pills">
              {person.department && <span className="pill">{person.department}</span>}
              {person.graduation_year && <span className="pill">Class of {person.graduation_year}</span>}
              {person.professional_domain && <span className="pill">{person.professional_domain}</span>}
              {person.mentorship_available && <span className="pill">Open to mentoring</span>}
            </div>
            <p className="summary">{person.bio || 'Part of the RVCE alumni community.'}</p>
            <div className="contact-links">
              {person.linkedin_url && <a href={person.linkedin_url} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
              {person.github_url && <a href={person.github_url} target="_blank" rel="noopener noreferrer">GitHub</a>}
              {person.professional_email && <a href={`mailto:${person.professional_email}`}>Email</a>}
              {person.phone_number && <a href={`tel:${person.phone_number}`}>Phone</a>}
            </div>
            <div className="card-bottom"><span>RVCE alumni</span><Link href={`/student/alumni/${person.user_id}`} style={{ color: '#135c3b', fontWeight: 700 }}>View profile →</Link></div>
          </article>)}
        </div>
        {pages > 1 && <nav className="pagination" aria-label="Alumni search pages">
          {page > 1 ? <Link className="btn light small" href={pageHref(page - 1)}>Previous</Link> : <span />}
          <span>Page {page} of {pages}</span>
          {page < pages ? <Link className="btn light small" href={pageHref(page + 1)}>Next</Link> : <span />}
        </nav>}
      </>}
  </main>;
}
