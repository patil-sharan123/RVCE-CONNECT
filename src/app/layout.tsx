import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/header';
export const metadata: Metadata = { title: 'RVCE Connect | Your campus network, for life', description: 'Find RVCE alumni, mentors and opportunities.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body><Header/>{children}<footer className="footer"><div className="shell" style={{display:'flex',justifyContent:'space-between'}}><span>© 2026 RVCE Connect · Built for the RVCE community</span><span>Privacy · Terms</span></div></footer></body></html> }
