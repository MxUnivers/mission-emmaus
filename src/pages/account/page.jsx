import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { apiFetch,setToken } from '../../lib/api';
import { isManagementRole,roleProfiles } from '../../lib/accountNavigation';
import WritingsList from '../../components/WritingsList';

const fields={name:'Nom affiché',firstName:'Prénom',lastName:'Nom de famille',phone:'Téléphone',country:'Pays',dialCode:'Indicatif téléphonique'};
const tabs=['Profil','Sécurité','Notifications','Contenus publiés','Mes contributions'];
const publicPages=[['/','Accueil'],['/about','À propos'],['/communities','Communautés'],['/programs','Programmes'],
  ['/events','Événements'],['/gallery','Galeries'],['/videos','Vidéos'],['/contact','Contact']];

export default function Account(){
  const {user,refreshRole}=useAuth();
  const [message,setMessage]=useState(''),[tab,setTab]=useState('Profil'),[busy,setBusy]=useState(false);
  const [profile,setProfile]=useState(()=>Object.fromEntries(Object.keys(fields).map(key=>[key,user?.[key] || ''])));
  const [notify,setNotify]=useState(user?.emailNotifications!==false);
  const [allNotifications,setAllNotifications]=useState(user?.notificationsEnabled!==false);
  const [currentPassword,setCurrent]=useState(''),[password,setPassword]=useState('');
  if(!user)return <section className="p-8"><Link to="/login">Connectez-vous</Link></section>;
  async function save(e,body,success){
    e.preventDefault();setBusy(true);setMessage('');
    try{await apiFetch('/api/account/me',{method:'PATCH',body});await refreshRole();setMessage(success);}
    catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  async function change(e){
    e.preventDefault();setBusy(true);setMessage('');
    try{const r=await apiFetch('/api/account/password',{method:'POST',body:{currentPassword,password}});
      setToken(r.token);setCurrent('');setPassword('');setMessage('Mot de passe modifié.');}
    catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  const role=roleProfiles[user.role] || roleProfiles.visitor;
  return <section className="mx-auto max-w-4xl space-y-5 px-4 py-24 md:py-28">
    <header className="rounded-xl border bg-white p-5"><h1 className="text-2xl font-bold">Mon compte</h1>
      <p className="mt-1 break-words text-slate-700">{user.email}</p>
      <p className="mt-3 font-semibold">{role.label}</p><p className="text-sm text-slate-600">{role.description}</p>
      {isManagementRole(user.role) && <Link to="/admin" className="mt-3 inline-block rounded bg-amber-500 px-4 py-2">Accéder à mon espace de gestion</Link>}
    </header>
    <nav aria-label="Rubriques du compte" className="flex flex-wrap gap-2">
      {tabs.map(name=><button key={name} type="button" aria-pressed={tab===name} onClick={()=>{setTab(name);setMessage('');}}
        className={'rounded-lg border px-3 py-2 text-sm '+(tab===name?'bg-amber-100 font-semibold':'bg-white')}>{name}</button>)}
    </nav>
    {message && <p role="status" className="rounded border bg-white p-3">{message}</p>}
    <div className="rounded-xl border bg-white p-5">
      {tab==='Profil' && <form onSubmit={e=>save(e,profile,'Profil enregistré.')} className="space-y-3">
        <h2 className="text-xl font-semibold">Informations personnelles</h2>
        {Object.entries(fields).map(([key,label])=><label key={key} className="block">{label}
          <input maxLength={200} className="mt-1 w-full rounded border p-2" value={profile[key]}
            onChange={e=>setProfile(p=>({...p,[key]:e.target.value}))}/></label>)}
        <button disabled={busy} className="rounded bg-amber-500 px-4 py-2">Enregistrer</button>
      </form>}
      {tab==='Sécurité' && <form onSubmit={change} className="space-y-3"><h2 className="text-xl font-semibold">Sécurité du compte</h2>
        {[[currentPassword,setCurrent,'Mot de passe actuel'],[password,setPassword,'Nouveau mot de passe']].map(([v,set,label])=><label className="block" key={label}>{label}
          <input className="mt-1 w-full rounded border p-2" type="password" required autoComplete={label==='Mot de passe actuel'?'current-password':'new-password'} value={v} onChange={e=>set(e.target.value)}/></label>)}
        <button disabled={busy} className="rounded bg-amber-500 px-4 py-2">Modifier le mot de passe</button></form>}
      {tab==='Notifications' && <form onSubmit={e=>save(e,{emailNotifications:notify,notificationsEnabled:allNotifications},'Préférences enregistrées.')} className="space-y-3">
        <h2 className="text-xl font-semibold">Préférences de notification</h2>
        <label className="block"><input type="checkbox" checked={notify} onChange={e=>setNotify(e.target.checked)}/> Recevoir les notifications par e-mail</label>
        <label className="block"><input type="checkbox" checked={allNotifications} onChange={e=>setAllNotifications(e.target.checked)}/> Autoriser toutes les notifications</label>
        <button disabled={busy} className="rounded bg-amber-500 px-4 py-2">Enregistrer</button></form>}
      {tab==='Contenus publiés' && <section className="space-y-3"><h2 className="text-xl font-semibold">Consulter le site</h2>
        <p className="text-sm text-slate-600">Retrouvez les contenus publiés par l’équipe.</p>
        <div className="grid gap-2 sm:grid-cols-2">{publicPages.map(([url,label])=><Link key={url} to={url} className="rounded border px-3 py-2 hover:bg-amber-50">{label}</Link>)}</div>
      </section>}
      {tab==='Mes contributions' && <WritingsList endpoint="/api/comments/mine"/>}
    </div>
  </section>;
}
