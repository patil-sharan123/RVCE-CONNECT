'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ResetPassword() {
  const router = useRouter();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') || '');
    if (password !== form.get('confirmPassword')) {
      setMessage('Passwords do not match.');
      setBusy(false);
      return;
    }
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to update your password.');
      setMessage(result.data.message);
      router.replace('/dashboard');
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to update your password.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="shell auth-shell"><section className="card auth-card">
    <span className="eyebrow">ACCOUNT RECOVERY</span>
    <h1 style={{ font: '750 30px Manrope', margin: '18px 0 7px' }}>Choose a new password</h1>
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field-label">New password<input className="field" name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></label>
      <label className="auth-field-label">Confirm password<input className="field" name="confirmPassword" type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></label>
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
    </form>
    {message && <p role="status">{message}</p>}
  </section></main>;
}
