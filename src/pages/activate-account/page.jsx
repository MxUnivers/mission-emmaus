import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useTranslation } from '../../hooks/useTranslation';

export default function ActivateAccount(){
  const [params,setParams]=useSearchParams();const {t}=useTranslation();
  const [token,setToken]=useState(()=>params.get('token'));
  const [password,setPassword]=useState(''),[confirm,setConfirm]=useState('');
  const [message,setMessage]=useState(''),[done,setDone]=useState(false),[busy,setBusy]=useState(false);
  useEffect(()=>{
    if(!params.has('token'))return;
    setToken(params.get('token'));
    const remaining=new URLSearchParams(params);remaining.delete('token');
    setParams(remaining,{replace:true});
  },[params,setParams]);
  async function submit(e){
    e.preventDefault();setMessage('');
    if(password!==confirm){setMessage(t('engagement.passwordMismatch'));return;}
    setBusy(true);
    try{await apiFetch('/api/account/activate',{method:'POST',body:{token,password}});
      setDone(true);setMessage(t('engagement.accountActivated'));setPassword('');setConfirm('');
    }catch(error){setMessage(t(error.status===400?'engagement.invalidLink':'common.error'));}
    finally{setBusy(false);}
  }
  return <section className="max-w-lg mx-auto p-8 space-y-4">
    <h1 className="text-2xl font-bold">{t('engagement.activateAccount')}</h1>
    {message && <p role="status">{message}</p>}
    {!token && <p>{t('engagement.invalidLink')}</p>}
    {token && !done && <form className="space-y-3" onSubmit={submit}>
      <label className="block">{t('register.password')}<input required minLength={8} type="password" autoComplete="new-password"
        className="border p-2 w-full" value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <label className="block">{t('register.confirmPassword')}<input required minLength={8} type="password" autoComplete="new-password"
        className="border p-2 w-full" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
      <button disabled={busy} className="bg-amber-500 px-4 py-2 rounded">{t('common.save')}</button>
    </form>}
    <Link className="underline" to="/login">{t('nav.login')}</Link>
  </section>;
}
