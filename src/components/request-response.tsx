'use client';
import { useState } from 'react';

export function RequestResponse({id,role,status,connectionId,connectionStatus}:{
  id:string;
  role:'student'|'alumni';
  status:string;
  connectionId:string|null;
  connectionStatus:string|null;
}){
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function update(decision:'accepted'|'declined'|'withdraw'|'end_connection'){
    setBusy(true);setMessage('');
    try{
      const response=decision==='end_connection'
        ? await fetch(`/api/connections/${connectionId}`,{method:'DELETE'})
        : await fetch(`/api/requests/${id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({decision})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error?.message||'Unable to update request.');
      location.reload();
    }catch(error){setMessage(error instanceof Error?error.message:'Unable to update request.');}
    finally{setBusy(false);}
  }
  return <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
    {role==='alumni'&&status==='pending'&&<><button className="btn small" disabled={busy} onClick={()=>update('accepted')}>Accept</button><button className="btn light small" disabled={busy} onClick={()=>update('declined')}>Decline</button></>}
    {role==='student'&&status==='pending'&&<button className="btn light small" disabled={busy} onClick={()=>update('withdraw')}>Cancel request</button>}
    {connectionId&&connectionStatus==='active'&&<button className="btn light small" disabled={busy} onClick={()=>update('end_connection')}>Withdraw connection</button>}
    {message&&<span role="alert" style={{fontSize:12,color:'#a3332b'}}>{message}</span>}
  </div>;
}
