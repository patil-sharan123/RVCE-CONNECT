import Link from 'next/link';

export function AdminNav({ active }: { active: 'alumni' | 'opportunities' }) {
  return <nav className="admin-nav" aria-label="Administration sections">
    <Link className={`btn light small${active === 'alumni' ? ' admin-nav-active' : ''}`} href="/admin/alumni">Alumni review</Link>
    <Link className={`btn light small${active === 'opportunities' ? ' admin-nav-active' : ''}`} href="/admin/opportunities">Opportunity review</Link>
  </nav>;
}
