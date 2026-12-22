'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

export default function AuthForm({ initialMode = 'login' }: { initialMode?: 'login' | 'signup' }) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [role, setRole] = useState<'student' | 'alumni'>('student');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const form = new FormData(event.currentTarget);
      const email = String(form.get('email') || '');
      const password = String(form.get('password') || '');
      if (mode === 'login') {
        const db = createClient();
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const response = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, full_name: String(form.get('name') || ''), role }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || 'Unable to create the account.');
        if (result.data.confirmationRequired) {
          setMessage('Check your email to confirm your account, then sign in.');
          return;
        }
        setMessage('Account created. Loading your profile…');
        window.location.assign('/dashboard');
        return;
      }

      if (mode === 'login') {
        setMessage('Signed in. Loading your account…');
        window.location.assign('/dashboard');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to authenticate.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="shell auth-shell">
    <section className="card auth-card">
      <span className="eyebrow">YOUR RVCE NETWORK</span>
      <h1 style={{ fontWeight: 700, fontSize: 28, letterSpacing: '-0.03em', margin: '18px 0 6px' }}>{mode === 'login' ? 'Welcome back' : 'Join the community'}</h1>
      <p style={{ color: 'var(--muted)', marginTop: 0, fontSize: 14 }}>{mode === 'login' ? 'Sign in to continue to RVCE Nexus.' : 'Create an account to get started.'}</p>
      <form className="auth-form" onSubmit={submit}>
        {mode === 'signup' && <>
          <label className="auth-field-label">Full name<input className="field" name="name" autoComplete="name" maxLength={120} required /></label>
          <fieldset style={{ border: 0, padding: 0, margin: '4px 0' }}>
            <legend style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>I am joining as</legend>
            <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', fontSize: 14 }}>
                <input type="radio" name="role-choice" value="student" checked={role === 'student'} onChange={() => setRole('student')} /> Student
              </label>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', fontSize: 14 }}>
                <input type="radio" name="role-choice" value="alumni" checked={role === 'alumni'} onChange={() => setRole('alumni')} /> Alumni
              </label>
            </div>
          </fieldset>
          <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0, lineHeight: 1.5 }}>Your account type is set at signup and does not change when you sign in. Alumni profiles remain private until an administrator approves verification.</p>
        </>}
        <label className="auth-field-label">Email address<input className="field" name="email" type="email" autoComplete="email" required /></label>
        <label className="auth-field-label">Password<input className="field" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} required /></label>
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      </form>
      {message && <p role="status" style={{ color: 'var(--ink)', fontSize: 13 }}>{message}</p>}
      <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 22 }}>
        {mode === 'login' ? 'New to RVCE Nexus?' : 'Already have an account?'}{' '}
        <button type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} style={{ border: 0, background: 'none', color: 'var(--ink)', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>
          {mode === 'login' ? 'Create an account' : 'Sign in'}
        </button>
      </p>
      {mode === 'login' && <p style={{ fontSize: 13, marginTop: 0, color: 'var(--muted)' }}><Link href="/forgot-password">Forgot your password?</Link></p>}
      <p style={{ fontSize: 12, color: 'var(--muted)' }}>By continuing, you agree to our <Link href="/terms" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>Terms</Link> and <Link href="/privacy" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>Privacy Policy</Link>.</p>
    </section>
  </main>;
}
