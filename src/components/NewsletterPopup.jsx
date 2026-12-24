import { siteSettings } from '../config/settings';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { Link } from 'react-router-dom';
import { useTranslation } from '../hooks/useTranslation';
import { useAuth } from '../hooks/useAuth';
export default function NewsletterPopup(){
  const {lang}=useTranslation();const {user}=useAuth();
  const [open,setOpen]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const [form,setForm]=useState({email:'',name:'',community:'',consent:false});
  useEffect(()=>{if(sessionStorage.getItem('newsletter-dismissed'))return;const timer=setTimeout(()=>setOpen(true),12000);return()=>clearTimeout(timer);},[]);
  useEffect(()=>{if(user)setForm(f=>({...f,email:user.email,name:user.name || ''}));},[user]);
  function close(){setOpen(false);sessionStorage.setItem('newsletter-dismissed','1');}
  async function submit(e){e.preventDefault();setBusy(true);try{
    const r=await apiFetch('/api/newsletter/subscribe',{method:'POST',body:{...form,language:lang}});setMessage(r.message);
  }catch(e){setMessage(e.message);}finally{setBusy(false);}}
  return open ? <aside role="dialog" aria-label="Newsletter" className="fixed bottom-4 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] bg-white shadow-xl border rounded-xl p-5">
    <button className="float-right" onClick={close} aria-label="Fermer">✕</button>
    <img src={siteSettings.newsletterImage || siteSettings.logo} alt="" className="w-full h-24 rounded-lg object-contain bg-amber-50 mb-3"/>
    <h2 className="text-lg font-bold">Newsletter {siteSettings.siteName}</h2>
    {message ? <><p role="status">{message}</p><button onClick={close}>Fermer</button></> : <form onSubmit={submit} className="space-y-2">
      {['name','email','community'].map((k,i)=><label key={k} className="block text-sm">{['Nom','E-mail','Communauté'][i]}<input className="border rounded p-2 w-full" type={k==='email'?'email':'text'} required={k==='email'} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
      <label className="text-sm"><input type="checkbox" required checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> J’accepte de recevoir les nouvelles par e-mail.</label>
      <button disabled={busy} className="bg-amber-500 rounded px-4 py-2">S’abonner</button>
      {!user && <Link to="/register" onClick={close} className="block text-sm underline">Créer un compte</Link>}
    </form>}
  </aside> : null;
}

