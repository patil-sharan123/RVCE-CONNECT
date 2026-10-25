'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export function Header(){const path=usePathname();return <header className="topbar"><div className="shell" style={{display:'flex',alignItems:'center',justifyContent:'space-between',width:'100%'}}><Link href="/" className="brand"><span className="brandmark">R</span>rvce connect</Link><nav className="nav"><Link className={path==='/directory'?'active':''} href="/directory">Alumni</Link><Link className="hide-mobile" href="/opportunities">Opportunities</Link><Link className="hide-mobile" href="/about">About</Link><Link className="btn small" href="/login">Sign in</Link></nav></div></header>}
