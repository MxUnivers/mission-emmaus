import Modal from '../../../components/Modal';
import { useConfirm } from '../../../components/ConfirmationProvider';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { useAuth } from '../../../hooks/useAuth';
import WritingsList from '../../../components/WritingsList';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';
import { roleProfiles } from '../../../lib/accountNavigation';
export default function AdminUsers({members=false}){
 const confirmAction=useConfirm();
 const {user}=useAuth();const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1),[selected,setSelected]=useState(null),[creating,setCreating]=useState(false),[message,setMessage]=useState('');
 const [form,setForm]=useState({name:'',email:'',password:'',role:'visitor'}),[note,setNote]=useState(''),[password,setPassword]=useState('');
 const [notes,setNotes]=useState([]),[notesPage,setNotesPage]=useState(1),[notesPages,setNotesPages]=useState(1);
 const [profile,setProfile]=useState({});
 const profileFields=['name','firstName','lastName','phone','country','dialCode'];
 async function loadNotes(id,number){const r=await apiFetch('/api/users/'+id+'/notes?page='+number+'&limit=10');setNotes(r.data);setNotesPages(r.pagination.pages);}
 useEffect(()=>{if(!selected?._id)return;let live=true;const id=selected._id;
   apiFetch('/api/users/'+id+'/notes?page='+notesPage+'&limit=10').then(r=>{if(live){setNotes(r.data);setNotesPages(r.pagination.pages);}}).catch(e=>live&&setMessage(e.message));
   return()=>{live=false;};
 },[selected?._id,notesPage]);
 async function load(){const r=await apiFetch('/api/users?page='+page+'&limit=20'+(members?'&role=visitor':'&staff=true'));setRows(r.data);setPages(r.pagination.pages);}
 useAdminResourceUpdates('users',()=>load().catch(e=>setMessage(e.message)));
 useEffect(()=>{load().catch(e=>setMessage(e.message));},[page,members]);
 async function update(id,body){try{const r=await apiFetch('/api/users/'+id,{method:'PATCH',body});setSelected(r);await load();setMessage('Compte mis à jour.');}catch(e){setMessage(e.message);}}
 async function create(e){e.preventDefault();if(form.role==='superadmin' && !await confirmAction('Créer un compte avec les droits de superadministrateur ?'))return;try{await apiFetch('/api/users',{method:'POST',body:form});setCreating(false);setForm({name:'',email:'',password:'',role:'visitor'});await load();setMessage('Compte créé.');}catch(e){setMessage(e.message);}}
 async function resetPassword(e){e.preventDefault();if(!await confirmAction('Modifier le mot de passe de ce compte ?'))return;try{await apiFetch('/api/users/'+selected._id+'/password',{method:'PATCH',body:{password}});setPassword('');setMessage('Mot de passe modifié.');}catch(e){setMessage(e.message);}}
 async function toggleActive(){if(await confirmAction(selected.isActive?'Bloquer ce compte ?':'Débloquer ce compte ?'))update(selected._id,{isActive:!selected.isActive});}
 async function changeRole(role){if(role===selected.role)return;if(await confirmAction('Modifier les droits de ce compte ?'))update(selected._id,{role});}
 async function addNote(){try{const r=await apiFetch('/api/users/'+selected._id+'/notes',{method:'POST',body:{text:note}});setSelected(r);setNote('');setNotesPage(1);await loadNotes(r._id,1);}catch(e){setMessage(e.message);}}
 return <section className="space-y-4"><h1 className="text-2xl font-bold">{members?'Comptes membres':'Comptes utilisateurs et administrateurs'}</h1>{message && <p role="status">{message}</p>}
 <button className="bg-amber-500 px-4 py-2" onClick={()=>{setForm({name:'',email:'',password:'',role:members?'visitor':'editor'});setCreating(true);}}>Créer un compte</button>
 {creating && <Modal title="Créer un compte" onClose={()=>setCreating(false)}><form onSubmit={create} className="bg-white p-4 space-y-2">{['name','email','password'].map(k=><label key={k} className="block">{k}<input required type={k==='password'?'password':k==='email'?'email':'text'} className="border p-2 w-full" value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
 <label>Rôle<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{(members?['visitor']:['editor','support','admin',...(user.role==='superadmin'?['superadmin']:[])]).map(r=><option key={r} value={r}>{roleProfiles[r].label}</option>)}</select></label>
 <p className="text-sm text-slate-600">{roleProfiles[form.role]?.description}</p><button className="block bg-amber-500 px-4 py-2">Créer</button></form></Modal>}
 {rows.map(r=><button key={r._id} onClick={()=>{setNotes([]);setNotesPage(1);setNote('');setProfile(Object.fromEntries(profileFields.map(k=>[k,r[k] || ''])));setSelected(r);}} className="block w-full text-left bg-white border p-3">{r.email} · {roleProfiles[r.role]?.label || r.role} · {r.isActive?'actif':'bloqué'}</button>)}
 <div className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(page-1)}>Précédent</button>{page}/{pages}<button disabled={page>=pages} onClick={()=>setPage(page+1)}>Suivant</button></div>
 {selected && <Modal title="Détails du compte" onClose={()=>setSelected(null)}><article className="bg-white border p-4 space-y-3"><button onClick={()=>setSelected(null)}>Fermer</button><h2 className="font-bold">{selected.email}</h2><p>{selected.name} · {roleProfiles[selected.role]?.label || selected.role}</p>
 <button disabled={selected._id===user._id} onClick={toggleActive}>{selected.isActive?'Bloquer le compte':'Débloquer'}</button>
 <label className="block"><input type="checkbox" checked={selected.emailNotifications!==false} onChange={e=>update(selected._id,{emailNotifications:e.target.checked})}/> Notifications e-mail</label>
 <label className="block"><input type="checkbox" checked={selected.notificationsEnabled!==false} onChange={e=>update(selected._id,{notificationsEnabled:e.target.checked})}/> Autoriser toutes les notifications</label>
 <label>Rôle<select value={selected.role} disabled={selected._id===user._id || (selected.role==='superadmin' && user.role!=='superadmin')} onChange={e=>changeRole(e.target.value)}>{['visitor','editor','support','admin',...(user.role==='superadmin' || selected.role==='superadmin'?['superadmin']:[])].map(r=><option key={r} value={r}>{roleProfiles[r].label}</option>)}</select></label>
 <p className="text-sm text-slate-600">{roleProfiles[selected.role]?.description}</p>
 <form className="space-y-2" onSubmit={e=>{e.preventDefault();update(selected._id,profile);}}>
 {profileFields.map(k=><label key={k} className="block">{k}<input className="border p-2 w-full" value={profile[k] || ''} onChange={e=>setProfile(p=>({...p,[k]:e.target.value}))}/></label>)}
 <button className="border px-3 py-2">Enregistrer les informations</button></form>
 <form onSubmit={resetPassword}><label>Nouveau mot de passe<input required minLength={8} type="password" className="border p-2 w-full" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="border px-3 py-2">Modifier le mot de passe</button></form>
 <WritingsList key={selected._id} endpoint={'/api/comments/author/'+selected._id} title="Écrits du compte" editable/>
 <h3>Notes</h3>{notes.map(n=><p key={n._id}>{n.text} · {new Date(n.createdAt).toLocaleDateString()}</p>)}
 <div className="flex gap-3"><button disabled={notesPage<=1} onClick={()=>setNotesPage(p=>p-1)}>Précédent</button>{notesPage}/{notesPages}<button disabled={notesPage>=notesPages} onClick={()=>setNotesPage(p=>p+1)}>Suivant</button></div>
 <textarea className="border w-full p-2" value={note} onChange={e=>setNote(e.target.value)}/><button onClick={addNote} disabled={!note.trim()}>Ajouter une note</button></article></Modal>}
 </section>;
}
