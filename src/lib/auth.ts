import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export type MemberProfile = {
  id: string;
  full_name: string;
  role: 'student' | 'alumni' | 'admin';
  department: string | null;
  graduation_year: number | null;
  profile_completed: boolean;
  profile_visibility: boolean;
  verification_status: string;
  account_status: string;
};

export async function requireMember() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) redirect('/login');
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile, error } = await db.from('profiles')
    .select('id,full_name,role,department,graduation_year,profile_completed,profile_visibility,verification_status,account_status')
    .eq('id', user.id).maybeSingle();
  if (error || !profile) redirect('/login');
  if (profile.account_status !== 'active') redirect('/login?status=inactive');
  return { db, user, profile: profile as MemberProfile };
}

export async function requireRole(role: 'student' | 'alumni') {
  const member = await requireMember();
  if (member.profile.role !== role) {
    if (member.profile.role === 'alumni') redirect('/alumni/dashboard');
    if (member.profile.role === 'student') redirect('/student/dashboard');
    redirect('/dashboard');
  }
  return member;
}
