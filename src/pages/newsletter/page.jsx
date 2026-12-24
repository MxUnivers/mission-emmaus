import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useTranslation } from '../../hooks/useTranslation';
export default function Newsletter(){
  const [params]=useSearchParams();const {lang}=useTranslation();
  const [message,setMessage]=useState(''),[done,setDone]=useState(false),[busy,setBusy]=useState(false);
  const [form,setForm]=useState({email:'',name:'',community:'',consent:false});
  const token=params.get('token'),action=params.get('action');
  async function act(kind){
    setBusy(true);
    try{const r=await apiFetch('/api/newsletter/'+kind,{method:'POST',body:{token}});setMessage(r.message);setDone(true);}
    catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  async function subscribe(e){
    e.preventDefault();setBusy(true);
    try{const r=await apiFetch('/api/newsletter/subscribe',{method:'POST',body:{...form,language:lang}});setMessage(r.message);setDone(true);}
    catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <section className="max-w-lg mx-auto p-8 space-y-4"><h1 className="text-2xl font-bold">Newsletter</h1>
    {message && <p role="status">{message}</p>}
    {token && !done && <>{action==='confirm-subscription' && <button disabled={busy} className="border p-2" onClick={()=>act('confirm')}>Confirmer mon abonnement</button>}
      {action==='unsubscribe' && <button disabled={busy} className="border p-2" onClick={()=>act('unsubscribe')}>Me désabonner</button>}</>}
    {!token && !done && <form onSubmit={subscribe} className="space-y-3">
      {[['name','Nom'],['email','E-mail'],['community','Communauté']].map(([key,label])=><label className="block" key={key}>{label}
        <input className="border p-2 w-full" required={key==='email'} type={key==='email'?'email':'text'} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
      <label><input type="checkbox" required checked={form.consent} onChange={e=>setForm({...form,consent:e.target.checked})}/> J’accepte de recevoir les nouvelles par e-mail.</label>
      <button disabled={busy} className="block bg-amber-500 px-4 py-2 rounded">S’abonner</button>
    </form>}
    <Link to="/register" className="underline">Créer un compte</Link>
  </section>;
}
