'use client';

import { FormEvent, useState } from 'react';
import { opportunityCreateSchema } from '@/lib/validation';

export function OpportunityForm() {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setMessage('');
    setError(false);
    const form = new FormData(formElement);
    const parsed = opportunityCreateSchema.safeParse({
      title: form.get('title'),
      opportunity_type: form.get('opportunity_type'),
      description: form.get('description'),
      application_url: form.get('application_url'),
      deadline: form.get('deadline'),
    });
    try {
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || 'Check the opportunity details.');
      const response = await fetch('/api/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to submit this opportunity.');
      formElement.reset();
      setMessage('Submitted for review. It will appear after an administrator publishes it.');
    } catch (submissionError) {
      setError(true);
      setMessage(submissionError instanceof Error ? submissionError.message : 'Unable to submit this opportunity.');
    } finally {
      setBusy(false);
    }
  }

  return <form className="card opportunity-form" onSubmit={submit}>
    <h2>Share an opportunity</h2>
    <p className="form-help">Post an internship, job, referral, event, or mentorship opportunity. Approved alumni submissions are reviewed before publishing.</p>
    <input className="field" name="title" required minLength={3} maxLength={160} placeholder="Title" />
    <select className="field" name="opportunity_type" defaultValue="internship" aria-label="Opportunity type">
      <option value="internship">Internship</option><option value="job">Job</option><option value="referral">Referral</option><option value="event">Event</option><option value="mentorship">Mentorship</option>
    </select>
    <textarea className="field" name="description" required minLength={20} maxLength={4000} rows={4} placeholder="Describe the opportunity and who should apply" />
    <div className="opportunity-form-row">
      <input className="field" name="application_url" type="url" placeholder="Application URL (https://...)" />
      <input className="field" name="deadline" type="date" aria-label="Application deadline" />
    </div>
    <div><button className="btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit opportunity'}</button>{message && <p role="status" className={error ? 'form-message form-message-error' : 'form-message'}>{message}</p>}</div>
  </form>;
}
