import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth';
import { Messages } from '@/components/messages';

export default async function MessagesPage() {
  const { profile } = await requireMember();
  if (profile.role !== 'student' && profile.role !== 'alumni') redirect('/dashboard');
  return <Messages currentUserId={profile.id} />;
}
