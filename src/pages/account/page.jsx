import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { apiFetch,setToken } from '../../lib/api';
import WritingsList from '../../components/WritingsList';
export default function Account(){
  const {user,refreshRole}=useAuth();const [message,setMessage]=useState('');
  const fields={name:'Nom affiché',firstName:'Prénom',lastName:'Nom de famille',phone:'Téléphone',country:'Pays',dialCode:'Indicatif téléphonique'};
  const [profile,setProfile]=useState(()=>Object.fromEntries(Object.keys(fields).map(key=>[key,user?.[key] || ''])));
  const [notify,setNotify]=useState(user?.emailNotifications !== false);
  const [allNotifications,setAllNotifications]=useState(user?.notificationsEnabled !== false);
  const [currentPassword,setCurrent]=useState(''),[password,setPassword]=useState('');
  if(!user)return <section className="p-8"><Link to="/login">Connectez-vous</Link></section>;
  async function save(e){e.preventDefault();try{await apiFetch('/api/account/me',{method:'PATCH',body:{...profile,emailNotifications:notify,notificationsEnabled:allNotifications}});await refreshRole();setMessage('Profil enregistré.');}catch(e){setMessage(e.message);}}
  async function change(e){e.preventDefault();try{const r=await apiFetch('/api/account/password',{method:'POST',body:{currentPassword,password}});setToken(r.token);setCurrent('');setPassword('');setMessage('Mot de passe modifié.');}catch(e){setMessage(e.message);}}
  return <section className="max-w-lg mx-auto p-8 space-y-4"><h1 className="text-2xl font-bold">Mon compte</h1><p>{user.email}</p>{message && <p role="status">{message}</p>}
    <form onSubmit={save} className="space-y-2">{Object.entries(fields).map(([key,label])=><label key={key} className="block">{label}
      <input maxLength={200} className="border p-2 w-full" value={profile[key]} onChange={e=>setProfile(p=>({...p,[key]:e.target.value}))}/></label>)}
    <label className="block"><input type="checkbox" checked={notify} onChange={e=>setNotify(e.target.checked)}/> Recevoir les notifications par e-mail</label>
    <label className="block"><input type="checkbox" checked={allNotifications} onChange={e=>setAllNotifications(e.target.checked)}/> Autoriser toutes les notifications</label>
    <button className="block bg-amber-500 px-4 py-2">Enregistrer</button></form>
    <form onSubmit={change} className="space-y-2">{[[currentPassword,setCurrent,'Mot de passe actuel'],[password,setPassword,'Nouveau mot de passe']].map(([v,set,label])=><label className="block" key={label}>{label}<input className="border p-2 w-full" type="password" required value={v} onChange={e=>set(e.target.value)}/></label>)}<button className="bg-amber-500 px-4 py-2">Modifier le mot de passe</button></form>
    <WritingsList endpoint="/api/comments/mine"/>
  </section>;
}

