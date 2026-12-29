'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

type PendingOpportunity = {
  id: string;
  title: string;
  opportunity_type: string;
  description: string;
  application_url: string | null;
  deadline: string | null;
  profiles: { full_name: string } | { full_name: string }[] | null;
};

export function AdminOpportunityReview({ opportunities: initial, page, total: initialTotal, pageSize }: {
  opportunities: PendingOpportunity[]; page: number; total: number; pageSize: number;
}) {
  const [opportunities, setOpportunities] = useState(initial);
  const [total, setTotal] = useState(initialTotal);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const pages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => { setOpportunities(initial); setTotal(initialTotal); }, [initial, initialTotal]);

  async function review(id: string, decision: 'published' | 'rejected') {
    setBusyId(id); setMessage('');
    try {
      const response = await fetch(`/api/admin/opportunities/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to update this opportunity.');
      setOpportunities(current => current.filter(item => item.id !== id));
      setTotal(current => Math.max(0, current - 1));
      setMessage(decision === 'published' ? 'Opportunity published.' : 'Opportunity rejected.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to update this opportunity.');
    } finally { setBusyId(''); }
  }

  if (opportunities.length === 0) return <div className="empty card"><h2>No opportunities are waiting for review</h2><p>New submissions will appear here with pending status.</p>{page > 1 && <Link className="btn light small" href={`/admin/opportunities?page=${page - 1}`}>Previous page</Link>}{message && <p role="status">{message}</p>}</div>;
  return <>
    <div className="results-heading"><p>{total} {total === 1 ? 'opportunity' : 'opportunities'} to review</p><span>Page {page} of {pages}</span></div>
    <div className="grid">{opportunities.map(item => {
      const poster = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
      return <article className="card admin-opportunity-card" key={item.id}>
        <span className="pill">{item.opportunity_type}</span><h2>{item.title}</h2>
        <p>Shared by {poster?.full_name || 'Alumnus'}{item.deadline ? ` · Apply by ${new Date(item.deadline).toLocaleDateString()}` : ''}</p>
        <p className="summary">{item.description}</p>
        {item.application_url && <a href={item.application_url} target="_blank" rel="noreferrer">View application link</a>}
        <div className="search-actions"><button className="btn" disabled={Boolean(busyId)} onClick={() => review(item.id, 'published')}>{busyId === item.id ? 'Saving…' : 'Publish'}</button><button className="btn light" disabled={Boolean(busyId)} onClick={() => review(item.id, 'rejected')}>Reject</button></div>
      </article>;
    })}</div>
    {message && <p role="status">{message}</p>}
    {pages > 1 && <nav className="pagination" aria-label="Opportunity review pages">{page > 1 ? <Link className="btn light small" href={`/admin/opportunities?page=${page - 1}`}>Previous</Link> : <span />}{page < pages ? <Link className="btn light small" href={`/admin/opportunities?page=${page + 1}`}>Next</Link> : <span />}</nav>}
  </>;
}
