import Link from 'next/link';
import { BriefcaseBusiness, ArrowUpRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { logApiError } from '@/lib/api-response';
import { OpportunityForm } from '@/components/opportunity-form';

type Opportunity = {
  id: string;
  title: string;
  opportunity_type: string;
  description: string;
  application_url: string | null;
  deadline: string | null;
  companies: { name: string } | { name: string }[] | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

export default async function Opportunities({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const params = await searchParams;
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.page || '1', 10) || 1));
  const pageSize = 12;
  const requestId = crypto.randomUUID();
  let rows: Opportunity[] = [];
  let total = 0;
  let errorMessage = configured ? '' : 'Configure Supabase to see published opportunities.';

  if (configured) {
    try {
      const db = await createClient();
      const { data, error, count } = await db.from('opportunities')
        .select('id,title,opportunity_type,description,application_url,deadline,companies(name),profiles!opportunities_posted_by_fkey(full_name)', { count: 'exact' })
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);
      if (error) {
        logApiError(requestId, '/opportunities', error);
        errorMessage = 'Opportunities are temporarily unavailable. Please try again later.';
      } else {
        rows = (data ?? []) as Opportunity[];
        total = count ?? 0;
      }
    } catch (error) {
      logApiError(requestId, '/opportunities', error);
      errorMessage = 'Opportunities are temporarily unavailable. Please try again later.';
    }
  }
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return <main className="shell opportunities-page">
    <section className="page-head"><span className="eyebrow"><BriefcaseBusiness size={13}/> FROM THE COMMUNITY</span><h1>Opportunities.</h1><p>Roles, internships, events, and mentorship shared by the RVCE network.</p></section>
    <OpportunityForm />
    {errorMessage ? <div className="empty card" role="alert">{errorMessage}</div> :
      rows.length === 0 ? <div className="empty card"><h3>Nothing posted just yet</h3><p>Community opportunities will show up here after they’re approved.</p></div> :
      <>
        <div className="grid opportunities-grid">{rows.map(opportunity => {
          const company = Array.isArray(opportunity.companies) ? opportunity.companies[0] : opportunity.companies;
          const poster = Array.isArray(opportunity.profiles) ? opportunity.profiles[0] : opportunity.profiles;
          return <article className="card opportunity-card" key={opportunity.id}>
          <span className="pill">{opportunity.opportunity_type}</span>
          <h3 style={{ marginTop: 14 }}>{opportunity.title}</h3>
          <p>{company?.name || 'RVCE community'} · shared by {poster?.full_name || 'Alumnus'}</p>
          <p className="summary">{opportunity.description}</p>
          <div className="card-bottom"><span>{opportunity.deadline ? `Apply by ${new Date(opportunity.deadline).toLocaleDateString()}` : 'Open opportunity'}</span>
            {opportunity.application_url && <a href={opportunity.application_url} rel="noreferrer" target="_blank" style={{ color: 'var(--ink)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>Details <ArrowUpRight size={13}/></a>}
          </div>
        </article>;
        })}</div>
        {pages > 1 && <nav className="pagination" aria-label="Opportunity pages">
          {page > 1 ? <Link className="btn light small" href={`/opportunities?page=${page - 1}`}>Previous</Link> : <span />}
          <span>Page {page} of {pages}</span>
          {page < pages ? <Link className="btn light small" href={`/opportunities?page=${page + 1}`}>Next</Link> : <span />}
        </nav>}
      </>}
  </main>;
}
