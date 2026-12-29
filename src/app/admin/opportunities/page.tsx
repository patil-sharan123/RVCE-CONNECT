import { logApiError } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth';
import { AdminOpportunityReview } from '@/components/admin-opportunity-review';
import { AdminNav } from '@/components/admin-nav';

type PendingOpportunity = {
  id: string;
  title: string;
  opportunity_type: string;
  description: string;
  application_url: string | null;
  deadline: string | null;
  created_at: string;
  profiles: { full_name: string } | { full_name: string }[] | null;
  total_count: number;
};

export default async function AdminOpportunities({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { db } = await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.page || '1', 10) || 1));
  const pageSize = 20;
  const { data, error, count } = await db.from('opportunities')
    .select('id,title,opportunity_type,description,application_url,deadline,created_at,profiles!opportunities_posted_by_fkey(full_name)', { count: 'exact' })
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .range((page - 1) * pageSize, page * pageSize - 1);

  if (error) {
    logApiError(crypto.randomUUID(), '/admin/opportunities', error);
    return <main className="shell"><section className="page-head"><span className="eyebrow">ADMINISTRATION</span><h1>Opportunity review.</h1></section><div className="empty card" role="alert">The opportunity review queue is temporarily unavailable.</div></main>;
  }
  const opportunities = (data ?? []) as PendingOpportunity[];
  const total = count ?? 0;
  return <main className="shell">
    <section className="page-head"><span className="eyebrow">ADMINISTRATION</span><h1>Opportunity review.</h1><p>Review community submissions before they appear on the Opportunities page.</p></section>
    <AdminNav active="opportunities" />
    <AdminOpportunityReview opportunities={opportunities} page={page} total={total || opportunities.length} pageSize={pageSize} />
  </main>;
}
