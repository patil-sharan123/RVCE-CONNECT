'use client';

import Image from 'next/image';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCheck, MessageCircle, Search, Send, Smile } from 'lucide-react';

type Conversation = { conversation_id: string; other_user_id: string; other_name: string; other_photo_url: string | null; last_message: string | null; last_message_at: string | null; unread_count: number };
type Message = { message_id: string; sender_id: string; sender_name?: string; body: string; created_at: string; is_mine?: boolean };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...init?.headers } });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || 'Something went wrong. Please try again.');
  return result.data as T;
}

function initials(name: string) { return name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
function shortTime(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  const today = new Date();
  return date.toDateString() === today.toDateString() ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
function Avatar({ name, photo, large = false }: { name: string; photo?: string | null; large?: boolean }) {
  return photo ? <Image className={`chat-avatar${large ? ' chat-avatar-large' : ''}`} src={photo} alt="" width={large ? 48 : 44} height={large ? 48 : 44} unoptimized /> : <span className={`chat-avatar chat-avatar-fallback${large ? ' chat-avatar-large' : ''}`}>{initials(name)}</span>;
}

export function Messages({ currentUserId }: { currentUserId: string }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    try { const data = await request<Conversation[]>('/api/conversations?page=1&page_size=50'); setConversations(data); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load conversations.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadConversations(); }, [loadConversations]);
  useEffect(() => {
    const requestedConversation = new URLSearchParams(window.location.search).get('conversation');
    if (requestedConversation && conversations.some(item => item.conversation_id === requestedConversation)) setSelectedId(requestedConversation);
  }, [conversations]);
  const selected = conversations.find(item => item.conversation_id === selectedId) ?? null;
  const visible = useMemo(() => conversations.filter(item => item.other_name.toLowerCase().includes(query.toLowerCase())), [conversations, query]);

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      const data = await request<Message[]>(`/api/conversations/${conversationId}/messages?page_size=100`);
      setMessages(data);
      await request(`/api/conversations/${conversationId}/read`, { method: 'PATCH' });
      setConversations(previous => previous.map(item => item.conversation_id === conversationId ? { ...item, unread_count: 0 } : item));
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load messages.'); }
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    void loadMessages(selectedId);
    const timer = window.setInterval(() => { void loadMessages(selectedId); void loadConversations(); }, 8000);
    return () => window.clearInterval(timer);
  }, [selectedId, loadMessages, loadConversations]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !selectedId || sending) return;
    setSending(true); setError('');
    try {
      const sent = await request<Message>(`/api/conversations/${selectedId}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
      setMessages(previous => [...previous, { ...sent, is_mine: true }]);
      setDraft('');
      await loadConversations();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to send your message.'); }
    finally { setSending(false); }
  }

  return <main className="shell messages-page">
    <section className="page-head messages-heading"><div><span className="eyebrow"><MessageCircle size={14}/> YOUR RVCE COMMUNITY</span><h1>Messages</h1><p>Good conversations can open new doors. Say hello to your network.</p></div><span className="messages-secure"><span/> Private conversations</span></section>
    {error && <p className="chat-error" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="Dismiss">×</button></p>}
    <section className={`chat-layout${selectedId ? ' chat-mobile-open' : ''}`} aria-label="Messages">
      <aside className="chat-sidebar">
        <div className="chat-sidebar-head"><div><h2>Your conversations</h2><p>{conversations.length} {conversations.length === 1 ? 'conversation' : 'conversations'}</p></div><span className="chat-total">{conversations.length}</span></div>
        <label className="chat-search"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search conversations" aria-label="Search conversations"/><kbd>⌘ K</kbd></label>
        <div className="chat-list">
          {loading ? <div className="chat-list-state">Loading your messages…</div> : visible.length ? visible.map(item => <button type="button" key={item.conversation_id} className={`chat-person${selectedId === item.conversation_id ? ' chat-person-active' : ''}`} onClick={() => { setSelectedId(item.conversation_id); setError(''); }}>
            <span className="chat-person-photo"><Avatar name={item.other_name} photo={item.other_photo_url}/></span><span className="chat-person-info"><span className="chat-person-line"><strong>{item.other_name}</strong><time>{shortTime(item.last_message_at)}</time></span><span className="chat-preview">{item.last_message || 'Start the conversation'}</span></span>{item.unread_count > 0 && <span className="chat-unread">{item.unread_count}</span>}
          </button>) : <div className="chat-list-state"><span className="chat-empty-icon"><MessageCircle size={20}/></span><strong>{query ? 'No results found' : 'No conversations yet'}</strong><span>{query ? 'Try another name.' : 'Once a connection is active, you can message each other here.'}</span>{!query && <a href="/student/alumni-network" className="chat-browse-link">Explore the alumni network →</a>}</div>}
        </div>
        <div className="chat-sidebar-foot"><span className="chat-online-dot"/> Your RVCE network, all in one place</div>
      </aside>
      <div className="chat-main">
        {selected ? <>
          <header className="chat-thread-head"><button className="chat-back" type="button" onClick={() => setSelectedId(null)} aria-label="Back to conversations"><ArrowLeft size={19}/></button><Avatar name={selected.other_name} photo={selected.other_photo_url} large/><div className="chat-thread-person"><strong>{selected.other_name}</strong><span><span className="chat-online-dot"/> RVCE community</span></div><span className="chat-header-note">A connection at RVCE <span>✳</span></span></header>
          <div className="chat-thread-body">
            <div className="chat-date-divider"><span>YOUR CONVERSATION</span></div>
            {messages.length === 0 ? <div className="chat-first-message"><div className="chat-first-art"><MessageCircle size={23}/></div><strong>Start with a hello</strong><span>Reach out to {selected.other_name.split(' ')[0]} and make a new connection.</span></div> : messages.map((message, index) => {
              const mine = message.is_mine ?? message.sender_id === currentUserId;
              const previous = messages[index - 1];
              const newGroup = !previous || previous.sender_id !== message.sender_id || new Date(message.created_at).getTime() - new Date(previous.created_at).getTime() > 5 * 60 * 1000;
              return <div className={`chat-message-row${mine ? ' chat-message-mine' : ''}${newGroup ? ' chat-message-new-group' : ''}`} key={message.message_id}>{!mine && newGroup && <Avatar name={message.sender_name || selected.other_name} photo={selected.other_photo_url}/>}<div className="chat-message-content">{!mine && newGroup && <span className="chat-message-author">{message.sender_name || selected.other_name}</span>}<div className="chat-bubble">{message.body}</div><span className="chat-message-time">{shortTime(message.created_at)}{mine && <CheckCheck size={14}/>}</span></div></div>;
            })}<div ref={bottom}/>
          </div>
          <form className="chat-compose" onSubmit={send}><div className="chat-input-wrap"><textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder={`Message ${selected.other_name.split(' ')[0]}…`} aria-label="Write a message" rows={1} maxLength={4000} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}/><button type="button" className="chat-emoji" aria-label="Emoji" onClick={() => setDraft(value => `${value}😊`)}><Smile size={20}/></button><button className="chat-send" type="submit" disabled={!draft.trim() || sending} aria-label="Send message"><Send size={18}/></button></div><span className="chat-compose-hint">Press <kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd> for a new line</span></form>
        </> : <div className="chat-welcome"><div className="chat-welcome-orbit chat-orbit-one"/><div className="chat-welcome-orbit chat-orbit-two"/><div className="chat-welcome-icon"><MessageCircle size={31}/><span>✳</span></div><h2>A little message can go a long way.</h2><p>Pick a conversation to catch up, ask for advice, or share what you’re working on.</p><div className="chat-welcome-divider"/><span className="chat-welcome-caption">MADE FOR THE RVCE COMMUNITY</span><div className="chat-welcome-avatars"><span>R</span><span>A</span><span>S</span><span>✳</span></div></div>}
      </div>
    </section>
  </main>;
}
