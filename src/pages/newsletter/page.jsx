import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useTranslation } from '../../hooks/useTranslation';
export default function Newsletter(){
  const [params]=useSearchParams();const {lang,t}=useTranslation();
  const [message,setMessage]=useState(''),[done,setDone]=useState(false),[busy,setBusy]=useState(false);
  const [form,setForm]=useState({email:'',name:'',community:'',consent:false});
  const token=params.get('token'),action=params.get('action');
  async function act(kind){
    setBusy(true);
    try{await apiFetch('/api/newsletter/'+kind,{method:'POST',body:{token}});setMessage(t(kind==='confirm'?'engagement.subscribed':'engagement.unsubscribed'));setDone(true);}
    catch(e){setMessage(t(e.status===400?'engagement.invalidLink':'common.error'));}finally{setBusy(false);}
  }
  async function subscribe(e){
    e.preventDefault();setBusy(true);
    try{await apiFetch('/api/newsletter/subscribe',{method:'POST',body:{...form,language:lang}});setMessage(t('engagement.subscriptionReceived'));setDone(true);}
    catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <section className="max-w-lg mx-auto p-8 space-y-4"><h1 className="text-2xl font-bold">{t('common.newsletter')}</h1>
    {message && <p role="status">{message}</p>}
    {token && !done && <>{action==='confirm-subscription' && <button disabled={busy} className="border p-2" onClick={()=>act('confirm')}>{t('engagement.confirmSubscription')}</button>}
      {action==='unsubscribe' && <button disabled={busy} className="border p-2" onClick={()=>act('unsubscribe')}>{t('engagement.unsubscribe')}</button>}</>}
    {!token && !done && <form onSubmit={subscribe} className="space-y-3">
      {['name','email','community'].map(key=><label className="block" key={key}>{t(key==='community'?'engagement.community':'common.'+key)}
        <input className="border p-2 w-full" required={key==='email'} type={key==='email'?'email':'text'} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
      <label><input type="checkbox" required checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> {t('engagement.consent')}</label>
      <button disabled={busy} className="block bg-amber-500 px-4 py-2 rounded">{t('common.subscribe')}</button>
    </form>}
    <Link to="/register" className="underline">{t('engagement.createAccount')}</Link>
  </section>;
}
