import { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
export default function ResetPassword(){
 const [params]=useSearchParams();const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[message,setMessage]=useState(''),[done,setDone]=useState(false);
 async function submit(e){e.preventDefault();if(password!==confirm){setMessage('Les mots de passe diffèrent.');return;}try{const r=await apiFetch('/api/account/reset',{method:'POST',body:{token:params.get('token'),password}});setMessage(r.message);setDone(true);}catch(e){setMessage(e.message);}}
 return <section className="max-w-lg mx-auto p-8 space-y-4"><h1 className="text-2xl font-bold">Réinitialiser le mot de passe</h1>
 {message && <p role="status">{message}</p>}{params.get('token') && !done && <form onSubmit={submit} className="space-y-2">{[[password,setPassword],[confirm,setConfirm]].map(([v,set],i)=><label key={i} className="block">{i?'Confirmation':'Nouveau mot de passe'}<input type="password" minLength={8} required className="border p-2 w-full" value={v} onChange={e=>set(e.target.value)}/></label>)}<button className="bg-amber-500 px-4 py-2">Enregistrer</button></form>}
 <Link className="underline" to="/login">Connexion</Link></section>;
}
