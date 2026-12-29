import { AdminAlumniReview } from '@/components/admin-alumni-review';
import { logApiError } from '@/lib/api-response';
import { requireAdmin } from '@/lib/auth';
import { AdminNav } from '@/components/admin-nav';

type ReviewAlumni = {
  user_id: string;
  full_name: string;
  department: string | null;
  graduation_year: number | null;
  verification_status: string;
  company_name: string | null;
  job_title: string | null;
  total_count: number;
};

export default async function AdminAlumniQueue({ searchParams }: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { db } = await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.page || '1', 10) || 1));
  const { data, error } = await db.rpc('admin_alumni_queue', {
    p_page: page,
    p_page_size: 20,
  });

  if (error) {
    logApiError(crypto.randomUUID(), '/admin/alumni', error);
    return <main className="shell">
      <section className="page-head"><span className="eyebrow">ADMINISTRATION</span><h1>Alumni review.</h1></section>
      <div className="empty card" role="alert">The alumni review queue is temporarily unavailable. Please try again later.</div>
    </main>;
  }

  const alumni = (data ?? []) as ReviewAlumni[];
  const total = Number(alumni[0]?.total_count ?? 0);

  return <main className="shell">
    <section className="page-head"><span className="eyebrow">ADMINISTRATION</span><h1>Alumni review.</h1><p>Approve completed alumni profiles to make them eligible for the student directory.</p></section>
    <AdminNav active="alumni" />
    <AdminAlumniReview alumni={alumni} page={page} total={total} pageSize={20} />
  </main>;
}
