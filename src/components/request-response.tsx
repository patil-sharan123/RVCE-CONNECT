'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
export function RequestResponse({id}:{id:string}){const [msg,setMsg]=useState('');async function respond(decision:'accepted'|'declined'){try{const db=createClient();const {error}=await db.rpc('respond_to_request',{p_request:id,p_decision:decision});if(error)throw error;location.reload()}catch(e){setMsg(e instanceof Error?e.message:'Unable to update request.')}}return <div style={{display:'flex',gap:8,alignItems:'center'}}><button className="btn small" onClick={()=>respond('accepted')}>Accept</button><button className="btn light small" onClick={()=>respond('declined')}>Decline</button>{msg&&<span role="status" style={{fontSize:12}}>{msg}</span>}</div>}
