'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';

export default function ForgotPassword() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email') }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to request a reset link.');
      setMessage(result.data.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to request a reset link.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="shell auth-shell"><section className="card auth-card">
    <span className="eyebrow">ACCOUNT RECOVERY</span>
    <h1 style={{ fontWeight: 700, fontSize: 28, letterSpacing: '-0.03em', margin: '18px 0 6px' }}>Reset your password</h1>
    <p style={{ color: 'var(--muted)', fontSize: 14 }}>We’ll send a reset link if an account matches that email.</p>
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field-label">Email address<input className="field" name="email" type="email" autoComplete="email" required /></label>
      <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
    </form>
    {message && <p role="status">{message}</p>}
    <p><Link href="/login">Back to sign in</Link></p>
  </section></main>;
}
