'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle } from 'lucide-react';

export function OpenChatButton({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function openChat() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Unable to open this conversation.');
      router.push(`/messages?conversation=${encodeURIComponent(result.data.conversation_id)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open this conversation.');
      setBusy(false);
    }
  }

  return <span className="open-chat-wrap"><button type="button" className="btn small" onClick={openChat} disabled={busy}><MessageCircle size={14}/>{busy ? 'Opening…' : 'Open chat'}</button>{error && <span role="alert" className="open-chat-error">{error}</span>}</span>;
}
