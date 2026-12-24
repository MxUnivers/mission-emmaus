import { siteSettings } from '../config/settings';
import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from '../hooks/useTranslation';
import { useAuth } from '../hooks/useAuth';
export default function NewsletterPopup(){
  const {lang,t}=useTranslation();const {user}=useAuth();const {pathname}=useLocation();
  const [open,setOpen]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false);
  const [form,setForm]=useState({email:'',name:'',community:'',consent:false});
  useEffect(()=>{
    setOpen(false);
    if(sessionStorage.getItem('newsletter-dismissed') ||
      /^\/(contact|login|register|setup-admin|reset-password|activate-account|account|newsletter)(\/|$)/.test(pathname))return;
    const timer=setTimeout(()=>{
      const active=document.activeElement;
      if(active?.closest('form, [role="dialog"]') || document.querySelector('[role="dialog"], [role="alertdialog"]'))return;
      setOpen(true);
    },12000);
    return()=>clearTimeout(timer);
  },[pathname]);
  useEffect(()=>{
    if(!open)return;
    const onFocus=e=>{
      if(e.target.closest?.('form, [role="dialog"]') && !e.target.closest('[data-newsletter-popup]')){
        setOpen(false);sessionStorage.setItem('newsletter-dismissed','1');
      }
    };
    document.addEventListener('focusin',onFocus);return()=>document.removeEventListener('focusin',onFocus);
  },[open]);
  useEffect(()=>{if(user)setForm(f=>({...f,email:user.email,name:user.name || ''}));},[user]);
  function close(){setOpen(false);sessionStorage.setItem('newsletter-dismissed','1');}
  async function submit(e){e.preventDefault();setBusy(true);setMessage('');try{
    await apiFetch('/api/newsletter/subscribe',{method:'POST',body:{...form,language:lang}});setMessage(t('engagement.subscriptionReceived'));setDone(true);
  }catch(e){setMessage(e.message);}finally{setBusy(false);}}
  return open ? <aside data-newsletter-popup role="dialog" aria-label={t('common.newsletter')} className="fixed bottom-2 right-2 sm:bottom-4 sm:right-4 z-50 w-[min(22rem,calc(100vw-1rem))] max-h-[70dvh] overflow-y-auto bg-white shadow-xl border rounded-xl p-4 sm:p-5">
    <button className="float-right" onClick={close} aria-label={t('common.close')}>✕</button>
    <img src={siteSettings.newsletterImage || siteSettings.logo} alt="" className="w-full h-24 rounded-lg object-contain bg-amber-50 mb-3"/>
    <h2 className="text-lg font-bold">{t('common.newsletter')} {siteSettings.siteName}</h2>
    {message && <p role="status">{message}</p>}
    {done ? <button onClick={close}>{t('common.close')}</button> : <form onSubmit={submit} className="space-y-2">
      {['name','email','community'].map(k=><label key={k} className="block text-sm">{t(k==='community'?'engagement.community':'common.'+k)}<input className="border rounded p-2 w-full" type={k==='email'?'email':'text'} required={k==='email'} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
      <label className="text-sm"><input type="checkbox" required checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> {t('engagement.consent')}</label>
      <button disabled={busy} className="bg-amber-500 rounded px-4 py-2">{t('common.subscribe')}</button>
      {!user && <Link to="/register" onClick={close} className="block text-sm underline">{t('engagement.createAccount')}</Link>}
    </form>}
  </aside> : null;
}

