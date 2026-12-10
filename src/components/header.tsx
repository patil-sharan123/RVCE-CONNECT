'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { SignOut } from './sign-out';
export function Header(){const path=usePathname();return <header className="topbar"><div className="shell" style={{display:'flex',alignItems:'center',justifyContent:'space-between',width:'100%'}}><Link href="/" className="brand"><Image src="/logo.png" alt="RVCE Nexus" width={32} height={32} style={{borderRadius:8,objectFit:'cover'}} />RVCE Nexus</Link><nav className="nav"><Link className={path==='/directory'?'active':''} href="/directory">Alumni</Link><Link className="hide-mobile" href="/opportunities">Opportunities</Link><Link className="hide-mobile" href="/about">About</Link><SignOut/><Link className="btn small" href="/login">Sign in</Link></nav></div></header>}
