import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { useTranslation } from '../../hooks/useTranslation';

export default function Register(){
  const {register}=useAuth();const {lang}=useTranslation();const navigate=useNavigate();
  const [form,setForm]=useState({name:'',email:'',password:'',confirm:'',community:'',consent:false});
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[created,setCreated]=useState(false);
  const set=(key,value)=>setForm(f=>({...f,[key]:value}));
  async function submit(e){
    e.preventDefault();setMessage('');
    if(form.password!==form.confirm){setMessage('Les mots de passe ne correspondent pas.');return;}
    setBusy(true);
    try{
      await register(form.email,form.password,{name:form.name});
      setCreated(true);
      if(form.consent){
        try{const r=await apiFetch('/api/newsletter/subscribe',{method:'POST',body:{email:form.email,name:form.name,community:form.community,consent:true,language:lang}});setMessage(r.message);}
        catch(e){setMessage('Compte créé. Abonnement non envoyé. '+e.message);}
      }
    }catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  return <section className="min-h-screen bg-stone-50 flex justify-center items-center p-5">
    <div className="bg-white rounded-xl shadow-sm max-w-md w-full p-6 space-y-4">
      <h1 className="text-2xl font-bold">{created?'Compte créé':'Créer un compte'}</h1>
      {message && <p role="status">{message}</p>}
      {created ? <button className="bg-amber-500 px-4 py-2 rounded" onClick={()=>navigate('/account')}>Mon compte</button> :
      <form onSubmit={submit} className="space-y-3">
        {[['name','Nom','text'],['email','E-mail','email'],['password','Mot de passe','password'],['confirm','Confirmer le mot de passe','password']].map(([key,label,type])=>
          <label key={key} className="block">{label}<input required type={type} minLength={type==='password'?8:undefined}
            className="border rounded w-full p-2" value={form[key]} onChange={e=>set(key,e.target.value)}/></label>)}
        <label className="block"><input type="checkbox" checked={form.consent} onChange={e=>set('consent',e.target.checked)}/> Recevoir la newsletter</label>
        {form.consent && <label className="block">Communauté<input className="border rounded w-full p-2" value={form.community} onChange={e=>set('community',e.target.value)}/></label>}
        <button disabled={busy} className="bg-amber-500 px-4 py-2 rounded">{busy?'Création…':'Créer mon compte'}</button>
      </form>}
      {!created && <Link to="/login" className="underline">Déjà inscrit ? Se connecter</Link>}
    </div>
  </section>;
}
