'use client';

import { FormEvent, useState } from 'react';

export function ReportProfileForm({ targetId }: { targetId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_user_id: targetId, reason }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to submit this report.');
      setMessage('Thank you. Your report was sent to the RVCE Nexus administrators.');
      setReason('');
      setOpen(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to submit this report.');
    } finally {
      setBusy(false);
    }
  }

  return <section style={{ margin: '20px 0 50px' }}>
    {!open ? <button type="button" className="btn light small" onClick={() => setOpen(true)}>Report profile</button> :
      <form className="card" onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
        <label>What is incorrect or inappropriate about this profile?
          <textarea className="field" rows={4} minLength={10} maxLength={1000} required value={reason} onChange={event => setReason(event.target.value)} style={{ display: 'block', width: '100%', marginTop: 6 }} />
        </label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Submit report'}</button>
          <button className="btn light" type="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </form>}
    {message && <p role="status" style={{ fontSize: 13, color: '#315d3d' }}>{message}</p>}
  </section>;
}
