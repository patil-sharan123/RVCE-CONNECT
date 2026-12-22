'use client';
import { FormEvent, useState } from 'react';
import { connectionRequestSchema } from '@/lib/validation';
import { MessageCircle } from 'lucide-react';
export function ConnectionForm({alumniId,mentorshipAvailable}:{alumniId:string;mentorshipAvailable:boolean}){
  const [message,setMessage]=useState('');
  const [error,setError]=useState(false);
  const [busy,setBusy]=useState(false);
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setBusy(true);setMessage('');setError(false);
    try{
      const formElement=e.currentTarget;const form=new FormData(formElement);
      const parsed=connectionRequestSchema.safeParse({type:form.get('type'),purpose:form.get('purpose'),message:form.get('message')});
      if(!parsed.success)throw new Error(parsed.error.issues[0]?.message||'Check your request details.');
      const response=await fetch('/api/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...parsed.data,alumni_id:alumniId})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error?.message||'Unable to send request.');
      setMessage('Request sent. You can track its status in your requests.');formElement.reset();
    }catch(e){setError(true);setMessage(e instanceof Error?e.message:'Unable to send request. Sign in with a student account first.');}
    finally{setBusy(false);}
  }
  return <form className="card" onSubmit={send} style={{display:'grid',gap:13,marginBottom:50}}>
    <h2 className="connection-form-title"><span className="connection-form-icon"><MessageCircle size={18}/></span>Start a conversation</h2>
    <p style={{color:'#75837a',margin:0}}>Your contact details remain private. The alumnus will receive your message in their requests.</p>
    <select className="field" name="type"><option value="connection">Connection request</option>{mentorshipAvailable&&<option value="mentorship">Mentorship request</option>}</select>
    <input className="field" name="purpose" minLength={3} maxLength={120} required placeholder="Purpose (e.g. Career advice)"/>
    <textarea className="field" name="message" minLength={20} maxLength={1500} required placeholder="Write a personalized message (20–1500 characters)" rows={4}/>
    <div><button className="btn" disabled={busy}>{busy?'Sending…':'Send request'}</button>{message&&<p role="status" style={{fontSize:13,color:error?'#a3332b':'#315d3d'}}>{message}</p>}</div>
  </form>;
}


