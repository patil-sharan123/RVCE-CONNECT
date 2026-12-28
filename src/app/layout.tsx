import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { Header } from '@/components/header';

export const metadata: Metadata = {
  title: 'RVCE Nexus | Your campus network, for life',
  description: 'Find RVCE alumni, mentors and opportunities on RVCE Nexus.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Header />
        {children}
        <footer className="footer">
          <div className="shell" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <span>© 2026 RVCE Nexus · Built for the RVCE community</span>
            <span style={{ display: 'flex', gap: 16 }}>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
