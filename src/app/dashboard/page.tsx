import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth';
export default async function Dashboard() {
  const { profile } = await requireMember();
  redirect(profile.role === 'alumni' ? '/alumni/dashboard' : profile.role === 'student' ? '/student/dashboard' : '/login');
}
