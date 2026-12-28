'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function SignOut(){
  const [signedIn,setSignedIn]=useState<boolean|null>(null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const router=useRouter();
  useEffect(()=>{const db=createClient();db.auth.getSession().then(({data})=>setSignedIn(Boolean(data.session))).catch(()=>setSignedIn(false));const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setSignedIn(Boolean(session)));return()=>subscription.unsubscribe()},[]);
  if(signedIn===null)return <span className="auth-nav-placeholder" aria-hidden="true"/>;
  if(!signedIn)return <Link className="btn small" href="/login">Sign in</Link>;
  return <><button type="button" className="btn light small" disabled={busy} onClick={async()=>{setBusy(true);setMessage('');try{const response=await fetch('/api/auth/logout',{method:'POST'});const result=await response.json();if(!response.ok)throw new Error(result.error?.message||'Unable to sign out.');setSignedIn(false);router.replace('/login');router.refresh()}catch(error){setMessage(error instanceof Error?error.message:'Unable to sign out.')}finally{setBusy(false)}}}>{busy?'Signing out…':'Sign out'}</button>{message&&<span role="alert" style={{fontSize:12,color:'#a3332b'}}>{message}</span>}</>;
}
