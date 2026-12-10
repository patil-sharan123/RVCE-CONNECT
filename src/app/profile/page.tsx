'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ProfileRoute() {
  const router = useRouter();
  const [message, setMessage] = useState('Loading your profile…');

  useEffect(() => {
    let active = true;
    fetch('/api/profile', { cache: 'no-store' })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || 'Please sign in.');
        if (!active) return;
        const profile = result.data.profile;
        const complete = profile.profile_completed && profile.department && profile.graduation_year;
        router.replace(profile.role === 'admin'
          ? '/admin/alumni'
          : profile.role === 'alumni'
            ? (complete ? '/alumni/profile/edit' : '/onboarding/alumni')
            : (complete ? '/student/profile' : '/onboarding/student'));
      })
      .catch(error => {
        if (active) setMessage(error instanceof Error ? error.message : 'Please sign in.');
      });
    return () => { active = false; };
  }, [router]);

  return <main className="shell" style={{ paddingTop: 50 }}><p role="status">{message}</p></main>;
}
