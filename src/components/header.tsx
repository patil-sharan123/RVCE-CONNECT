'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { SignOut } from './sign-out';

export function Header() {
  const path = usePathname();
  return (
    <header className="topbar">
      <div className="shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
        <Link href="/" className="brand">
          <Image src="/logo.png" alt="RVCE Nexus" width={28} height={28} style={{ borderRadius: 6, objectFit: 'cover' }} />
          RVCE Nexus
        </Link>
        <nav className="nav">
          <Link className={path === '/directory' || path.startsWith('/student/alumni-network') ? 'active' : ''} href="/directory">
            Alumni
          </Link>
          <Link className={`hide-mobile${path === '/opportunities' ? ' active' : ''}`} href="/opportunities">
            Opportunities
          </Link>
          <Link className={path.startsWith('/messages') ? 'active' : ''} href="/messages">
            Messages
          </Link>
          <Link className={`hide-mobile${path === '/about' ? ' active' : ''}`} href="/about">
            About
          </Link>
          <SignOut />
        </nav>
      </div>
    </header>
  );
}
