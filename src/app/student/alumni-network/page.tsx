import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { requireRole } from '@/lib/auth';
import { BlockUserButton } from '@/components/block-user-button';
import { OpenChatButton } from '@/components/open-chat-button';

type SearchResult = {
  user_id: string; full_name: string; department: string | null; graduation_year: number | null;
  profile_photo_url: string | null; company_name: string | null; job_title: string | null;
  professional_domain: string | null; skills: string[] | null; bio: string | null;
  experience_years: number | null; linkedin_url: string | null; github_url: string | null;
  professional_email: string | null; phone_number: string | null; mentorship_available: boolean; total_count: number;
};
type Params = Record<string, string | string[] | undefined>;
const value = (params: Params, key: string) => Array.isArray(params[key]) ? params[key]?.[0] ?? '' : params[key] ?? '';
const searchText = (params: Params, key: string) => value(params, key).trim().slice(0, 120);

export default async function StudentAlumniNetwork({ searchParams }: { searchParams: Promise<Params> }) {
  const { db, profile } = await requireRole('student');
  if (!profile.profile_completed || !profile.department || !profile.graduation_year) redirect('/onboarding/student');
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
    p_company: company || null, p_course: course || null, p_graduation_year: graduationYear,
    p_domain: domain || null, p_job_title: jobTitle || null, p_page: page, p_page_size: 12,
    p_user_id: null, p_skill: skill || null, p_sort: sort,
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
  const clearFilterHref = (remove: string) => {
    const query = new URLSearchParams();
    Object.entries(filterValues).forEach(([key, current]) => { if (key !== remove && current) query.set(key, current); });
    return `/student/alumni-network${query.size ? `?${query.toString()}` : ''}`;
  };
  const activeFilters = [
    ['company', 'Company', company], ['course', 'Branch', course], ['graduation_year', 'Class', graduationYearText],
    ['domain', 'Domain', domain], ['job_title', 'Role', jobTitle], ['skill', 'Skill', skill],
  ].filter((item): item is [string, string, string] => Boolean(item[2]));

  return <main className="shell alumni-page">
    <section className="alumni-hero">
      <div className="alumni-hero-copy"><span className="eyebrow">RVCE ALUMNI NETWORK</span><h1>Good things start with a connection.</h1><p>Find the people who have been where you want to go.</p></div>
      <form className="alumni-search-form" action="/student/alumni-network" method="get">
        <div className="alumni-search-bar"><Search size={20}/><label className="alumni-search-input"><span>COMPANY</span><input name="company" defaultValue={company} placeholder="Search companies, e.g. Google" aria-label="Company name"/></label><span className="alumni-search-separator"/><label className="alumni-search-input"><span>BRANCH</span><input name="course" defaultValue={course} placeholder="Search RVCE branch" aria-label="Branch or department"/></label><button className="btn alumni-search-submit" type="submit">Find alumni</button></div>
        <details className="more-filters" open={Boolean(graduationYearText || domain || jobTitle || skill)}><summary><SlidersHorizontal size={15}/> More filters <span>{[graduationYearText, domain, jobTitle, skill].filter(Boolean).length || ''}</span></summary><div className="more-filters-panel">
          <label>Graduation year<input className="field" name="graduation_year" type="number" min="1960" max="2100" defaultValue={graduationYearText} placeholder="Any year" /></label>
          <label>Professional domain<input className="field" name="domain" defaultValue={domain} placeholder="e.g. Data Science" /></label>
          <label>Job title<input className="field" name="job_title" defaultValue={jobTitle} placeholder="e.g. Product Manager" /></label>
          <label>Skill<input className="field" name="skill" defaultValue={skill} placeholder="e.g. Python" /></label>
          <input type="hidden" name="sort" value={sort}/><button className="btn small" type="submit">Apply filters</button><Link href="/student/alumni-network" className="btn light small">Clear all</Link>
        </div></details>
      </form>
      <div className="alumni-hero-foot"><span>Built on the RVCE bond</span><span>Connect · Learn · Give back</span></div>
    </section>

    {activeFilters.length > 0 && <div className="active-filter-chips">{activeFilters.map(([key, label, current])=><Link key={key} href={clearFilterHref(key)} className="filter-chip">{label}: {current}<X size={13}/></Link>)}</div>}
    {error ? <div className="empty card alumni-empty" role="alert"><div className="alumni-empty-mark"><Search size={21}/></div><h2>Alumni search is unavailable</h2><p>Please try again in a moment.</p></div> : people.length === 0 ?
      <div className="empty card alumni-empty"><div className="alumni-empty-mark"><Search size={21}/></div><h2>No alumni found yet</h2><p>Try another company, branch, or filter. Approved alumni with directory visibility will appear here.</p><Link href="/student/alumni-network" className="btn light small">Clear filters</Link></div> : <>
        <div className="results-heading alumni-results-heading"><div><span className="results-kicker">YOUR NETWORK</span><p>{count} {count === 1 ? 'alumnus' : 'alumni'} found</p></div><form className="alumni-sort-form" method="get" action="/student/alumni-network"><span>Sort by</span>{Object.entries({company,course,graduation_year:graduationYearText,domain,job_title:jobTitle,skill}).map(([key,val])=>val?<input type="hidden" name={key} value={val} key={key}/>:null)}<select className="field" name="sort" defaultValue={sort} aria-label="Sort alumni"><option value="name_asc">Name A–Z</option><option value="name_desc">Name Z–A</option><option value="year_desc">Newest class</option></select><button className="btn light small" type="submit">Apply</button></form></div>
        <div className="network-results">
          {people.map(person => <article className="card alumni-card" key={person.user_id}>
            <div className="alumni-card-heading">
              {person.profile_photo_url ? <Image className="alumni-photo" src={person.profile_photo_url} alt={`${person.full_name} profile`} width={60} height={60} unoptimized referrerPolicy="no-referrer" /> : <div className="avatar alumni-photo-placeholder" aria-hidden="true">{person.full_name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</div>}
              <div><h2>{person.full_name}</h2><p>{person.job_title || 'RVCE Alumnus'}{person.company_name ? ` · ${person.company_name}` : ''}</p></div>
            </div>
            <div className="alumni-pills">
              {person.department && <span className="pill alumni-branch-tag">{person.department}</span>}
              {person.graduation_year && <span className="pill alumni-year-tag">Class of {person.graduation_year}</span>}
              {person.professional_domain && <span className="pill">{person.professional_domain}</span>}
              {person.skills?.slice(0, 3).map(skillTag => <span className="pill alumni-skill-tag" key={skillTag}>{skillTag}</span>)}
              {person.mentorship_available && <span className="pill alumni-mentor-tag">✦ Open to mentoring</span>}
            </div>
            <p className="summary">{person.bio || 'Part of the RVCE alumni community.'}</p>
            <div className="alumni-card-actions"><Link href={`/student/alumni/${person.user_id}`} className="btn light small">View profile</Link><OpenChatButton userId={person.user_id}/><BlockUserButton userId={person.user_id} name={person.full_name}/></div>
          </article>)}
        </div>
        {pages > 1 && <nav className="pagination" aria-label="Alumni search pages">{page > 1 ? <Link className="btn light small" href={pageHref(page - 1)}>Previous</Link> : <span/>}<span>Page {page} of {pages}</span>{page < pages ? <Link className="btn light small" href={pageHref(page + 1)}>Next</Link> : <span/>}</nav>}
      </>}
  </main>;
}
