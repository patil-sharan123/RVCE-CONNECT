'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function BlockUserButton({ userId, name }: { userId: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function block() {
    if (!window.confirm(`Block ${name}? They won't be able to connect or message you.`)) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/blocks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user_id: userId }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to block this person.');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to block this person.');
    } finally { setBusy(false); }
  }

  return <span className="block-user-wrap"><button className="btn light small block-user-btn" type="button" disabled={busy} onClick={block}>{busy ? 'Blocking…' : 'Block'}</button>{error && <span className="block-user-error" role="alert">{error}</span>}</span>;
}
