'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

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

export function AdminAlumniReview({ alumni: initialAlumni, page, total: initialTotal, pageSize }: {
  alumni: ReviewAlumni[];
  page: number;
  total: number;
  pageSize: number;
}) {
  const [alumni, setAlumni] = useState(initialAlumni);
  const [total, setTotal] = useState(initialTotal);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const pages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => {
    setAlumni(initialAlumni);
    setTotal(initialTotal);
  }, [initialAlumni, initialTotal]);

  async function review(userId: string, decision: 'approved' | 'rejected') {
    setBusyId(userId);
    setMessage('');
    try {
      const response = await fetch(`/api/admin/alumni/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to update alumni verification.');
      if (decision === 'approved') {
        setAlumni(current => current.filter(person => person.user_id !== userId));
        setTotal(current => Math.max(0, current - 1));
      } else {
        setAlumni(current => current.map(person => person.user_id === userId
          ? { ...person, verification_status: 'rejected' }
          : person));
      }
      setMessage(decision === 'approved' ? 'Profile approved.' : 'Profile marked for follow-up.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to update alumni verification.');
    } finally {
      setBusyId('');
    }
  }

  if (alumni.length === 0) {
    return <div className="empty card">
      <h2>{total === 0 ? 'No alumni are waiting for review' : 'No reviews on this page'}</h2>
      <p>Alumni become searchable after they complete their profile and an administrator approves it. This project does not include demo alumni accounts.</p>
      {page > 1 && <Link className="btn light small" href={`/admin/alumni?page=${page - 1}`}>Previous page</Link>}
      {message && <p role="status">{message}</p>}
    </div>;
  }

  return <>
    <div className="results-heading"><p>{total} {total === 1 ? 'profile' : 'profiles'} to review</p><span>Page {page} of {pages}</span></div>
    <div className="grid">
      {alumni.map(person => <article className="card" key={person.user_id}>
        <span className="pill">{person.verification_status}</span>
        <h2>{person.full_name}</h2>
        <p>{[person.job_title, person.company_name, person.department, person.graduation_year].filter(Boolean).join(' · ') || 'No professional details provided'}</p>
        {(!person.full_name.trim() || !person.department || !person.graduation_year) && <p role="status">Complete the required name, course, and graduation year before approval.</p>}
        <div className="search-actions">
          <button className="btn" type="button" disabled={Boolean(busyId) || !person.full_name.trim() || !person.department || !person.graduation_year} onClick={() => review(person.user_id, 'approved')}>
            {busyId === person.user_id ? 'Saving…' : 'Approve'}
          </button>
          <button className="btn light" type="button" disabled={Boolean(busyId)} onClick={() => review(person.user_id, 'rejected')}>
            Request changes
          </button>
        </div>
      </article>)}
    </div>
    {message && <p role="status">{message}</p>}
    {pages > 1 && <nav className="pagination" aria-label="Alumni review pages">
      {page > 1 ? <Link className="btn light small" href={`/admin/alumni?page=${page - 1}`}>Previous</Link> : <span />}
      <span>Page {page} of {pages}</span>
      {page < pages ? <Link className="btn light small" href={`/admin/alumni?page=${page + 1}`}>Next</Link> : <span />}
    </nav>}
  </>;
}
