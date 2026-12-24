import { useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
export default function RegistrationModal({type,item,onClose}){
 const {user}=useAuth();const [form,setForm]=useState({firstName:user?.firstName || '',lastName:user?.lastName || '',email:user?.email || '',phone:'',requestedAt:'',note:''});
 const [message,setMessage]=useState(''),[done,setDone]=useState(false),[busy,setBusy]=useState(false);
 async function submit(e){e.preventDefault();setBusy(true);try{
  const body={...form,[type==='community'?'community':'program']:item._id || item.id};
  if(type==='program')body.requestedAt=new Date(form.requestedAt).toISOString();
  const r=await apiFetch(type==='community'?'/api/community-registrations':'/api/appointments',{method:'POST',body});
  setMessage(r.message);setDone(true);
 }catch(e){setMessage(e.message);}finally{setBusy(false);}}
 return <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
 <div className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90dvh] overflow-auto space-y-3"><button className="float-right" onClick={onClose} aria-label="Fermer">✕</button>
 <h2 className="text-xl font-bold">{type==='community'?'Rejoindre la communauté':'Prendre rendez-vous'}</h2>
 {message && <p role="status">{message}</p>}
 {!done && <form onSubmit={submit} className="space-y-2">{['firstName','lastName','email','phone',...(type==='program'?['requestedAt','note']:[])].map(k=><label className="block" key={k}>{({firstName:'Prénom',lastName:'Nom',email:'E-mail',phone:'Téléphone',requestedAt:'Date souhaitée',note:'Note'})[k]}
 <input className="border p-2 w-full" required={['firstName','lastName','email','requestedAt'].includes(k)} type={k==='email'?'email':k==='requestedAt'?'datetime-local':'text'} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
 <button disabled={busy} className="bg-amber-500 px-4 py-2">Envoyer</button></form>}
 </div></div>;
}

