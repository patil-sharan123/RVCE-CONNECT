import Link from 'next/link';
import { redirect } from 'next/navigation';
import { RequestResponse } from '@/components/request-response';
import { OpenChatButton } from '@/components/open-chat-button';
import { requireMember } from '@/lib/auth';

type RequestRow = {
  request_id: string;
  request_type: string;
  purpose: string;
  message: string;
  status: string;
  created_at: string;
  student_id: string;
  student_name: string;
  alumni_id: string;
  alumni_name: string;
  connection_id: string | null;
  connection_status: string | null;
  total_count: number;
};

export default async function Requests({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { db, profile } = await requireMember();
  const role = profile.role;
  if (role !== 'student' && role !== 'alumni') redirect('/dashboard');
  const params = await searchParams;
  const page = Math.max(1, Math.min(100000, Number.parseInt(params.page || '1', 10) || 1));
  const pageSize = 20;
  const { data, error } = await db.rpc('list_my_requests', {
    p_page: page,
    p_page_size: pageSize,
    p_status: null,
  });
  const requests = (data ?? []) as RequestRow[];
  const total = Number(requests[0]?.total_count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return <main className="shell">
    <section className="page-head"><span className="eyebrow">YOUR CONNECTIONS</span><h1>Connection requests</h1><p>Review requests you’ve sent or received, see their status, and manage your connections.</p></section>
    {error ? <div className="empty card" role="alert">Your requests are temporarily unavailable. Please try again later.</div> :
      requests.length === 0 ? <div className="empty card"><h3>No requests yet</h3><p>When you send or receive a request, it’ll appear here.</p></div> :
      <>
        <div className="results-heading"><p>{total} {total === 1 ? 'request' : 'requests'}</p><span>Page {page} of {totalPages}</span></div>
        <div className="grid">{requests.map(request => <article className="card" key={request.request_id}>
          <div className="card-top">
            <h3>{role === 'alumni' ? request.student_name : request.alumni_name}</h3>
            <span className="pill">{request.status}</span>
          </div>
          <p>{request.request_type === 'mentorship' ? 'Mentorship request' : 'Connection request'} · {request.purpose}</p>
          <p className="summary">“{request.message}”</p>
          <div className="card-bottom"><span>{new Date(request.created_at).toLocaleDateString()}</span><span>{request.request_type}</span></div>
          {request.status === 'accepted' && <div className="request-chat-action"><OpenChatButton userId={role === 'student' ? request.alumni_id : request.student_id}/><span>Continue your conversation with {role === 'student' ? request.alumni_name : request.student_name}</span></div>}
          <RequestResponse id={request.request_id} role={role} status={request.status}
            connectionId={request.connection_id} connectionStatus={request.connection_status} />
        </article>)}</div>
        {totalPages > 1 && <nav className="pagination" aria-label="Connection request pages">
          {page > 1 ? <Link className="btn light small" href={`/requests?page=${page - 1}`}>Previous</Link> : <span />}
          <span>Page {page} of {totalPages}</span>
          {page < totalPages ? <Link className="btn light small" href={`/requests?page=${page + 1}`}>Next</Link> : <span />}
        </nav>}
      </>}
  </main>;
}
