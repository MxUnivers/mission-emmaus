import { useEffect, useState } from 'react';
import Modal from '../../../components/Modal';
import { useConfirm } from '../../../components/ConfirmationProvider';
import { apiFetch } from '../../../lib/api';
import { useAuth } from '../../../hooks/useAuth';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';

const langs=['fr','en','de','zh','es','it','pt'];
export default function AdminNewsletter(){
 const confirmAction=useConfirm();
 const {role}=useAuth();
 const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1);
 const [message,setMessage]=useState(''),[subject,setSubject]=useState(''),[text,setText]=useState(''),[selected,setSelected]=useState([]);
 const [detail,setDetail]=useState(null),[detailMessage,setDetailMessage]=useState(''),[note,setNote]=useState('');
 const [notes,setNotes]=useState([]),[notesPage,setNotesPage]=useState(1),[notesPages,setNotesPages]=useState(1);
 const [inviting,setInviting]=useState(false);
 async function load(){const r=await apiFetch('/api/newsletter?page='+page+'&limit=20');setRows(r.data);setPages(r.pagination.pages);}
 useAdminResourceUpdates('newsletter',()=>load().catch(e=>setMessage(e.message)));
 useEffect(()=>{let live=true;apiFetch('/api/newsletter?page='+page+'&limit=20').then(r=>{
   if(live){setRows(r.data);setPages(r.pagination.pages);}
 }).catch(e=>live&&setMessage(e.message));return()=>{live=false;};},[page]);
 async function loadNotes(id,p){const r=await apiFetch('/api/newsletter/'+id+'/notes?page='+p+'&limit=10');setNotes(r.data);setNotesPages(r.pagination.pages);}
 useEffect(()=>{if(!detail?._id)return;let live=true;
   apiFetch('/api/newsletter/'+detail._id+'/notes?page='+notesPage+'&limit=10').then(r=>{
     if(live){setNotes(r.data);setNotesPages(r.pagination.pages);}
   }).catch(e=>live&&setDetailMessage(e.message));return()=>{live=false;};
 },[detail?._id,notesPage]);
 async function open(id){try{
   const r=await apiFetch('/api/newsletter/'+id);
   setNotes([]);setNotesPage(1);setNote('');setDetailMessage('');setDetail(r);
 }catch(e){setMessage(e.message);}}
 async function save(e){e.preventDefault();try{
   const r=await apiFetch('/api/newsletter/'+detail._id,{method:'PATCH',body:{
     name:detail.name,community:detail.community,language:detail.language
   }});
   setDetail(d=>({...d,...r}));setDetailMessage('Informations enregistrées.');await load();
 }catch(e){setDetailMessage(e.message);}}
 async function unsubscribe(){if(!await confirmAction({message:'Désabonner cette personne ?',label:'Désabonner'}))return;try{
   const r=await apiFetch('/api/newsletter/'+detail._id,{method:'PATCH',body:{status:'unsubscribed'}});
   setDetail(r);setSelected(s=>s.filter(id=>id!==r._id));setDetailMessage('Abonnement désactivé.');await load();
 }catch(e){setDetailMessage(e.message);}}
 async function addNote(e){e.preventDefault();try{
   await apiFetch('/api/newsletter/'+detail._id+'/notes',{method:'POST',body:{text:note}});
   setNote('');setNotesPage(1);await loadNotes(detail._id,1);
 }catch(e){setDetailMessage(e.message);}}
 async function invite(){
   if(!await confirmAction({message:detail.accountInvitationPending?'Renvoyer une invitation à cet abonné ?':'Créer ou associer un compte pour cet abonné ?'}))return;
   setInviting(true);try{
     const r=await apiFetch('/api/newsletter/'+detail._id+'/account',{method:'POST'});
     setDetail(d=>({...d,user:r.user,accountInvitationPending:r.invitationPending,accountActive:r.active}));
     setDetailMessage(r.queued?'Invitation mise en file d’envoi.':r.invitationPending?'Une invitation a déjà été demandée récemment.':'Compte associé.');
     await load();
   }catch(e){setDetailMessage(e.message);}finally{setInviting(false);}
 }
 async function send(e){e.preventDefault();if(!await confirmAction({message:'Mettre ces e-mails en file d’envoi ?',label:'Envoyer'}))return;try{
   const r=await apiFetch('/api/newsletter/broadcast',{method:'POST',body:{subject,text,...(selected.length?{subscriberIds:selected}:{})}});
   setMessage(r.queued+' e-mails en attente.');setSelected([]);
 }catch(e){setMessage(e.message);}}
 return <section className="space-y-4"><h1 className="text-2xl font-bold">Abonnés à la newsletter</h1>
   {message && <p role="status">{message}</p>}
   {rows.map(r=><div key={r._id} className="flex items-center gap-3 border p-3 bg-white">
     <input type="checkbox" aria-label={'Sélectionner '+r.email} disabled={r.status!=='active'}
       checked={selected.includes(r._id)} onChange={e=>setSelected(e.target.checked?[...selected,r._id]:selected.filter(id=>id!==r._id))}/>
     <button className="text-left flex-1" onClick={()=>open(r._id)}>{r.email} · {r.name} · {r.community} · {r.status}</button>
   </div>)}
   <div className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Précédent</button>{page}/{pages}<button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Suivant</button></div>
   <form onSubmit={send} className="bg-white p-4 space-y-2"><h2 className="font-bold">Relancer {selected.length? 'la sélection':'tous les abonnés actifs'}</h2>
     <input required placeholder="Objet" className="border p-2 w-full" value={subject} onChange={e=>setSubject(e.target.value)}/>
     <textarea required placeholder="Message" className="border p-2 w-full" value={text} onChange={e=>setText(e.target.value)}/>
     <button className="bg-amber-500 px-4 py-2">Envoyer</button>
   </form>
   {detail && <Modal title="Détails de l’abonné" onClose={()=>setDetail(null)}>
     {detailMessage && <p role="status">{detailMessage}</p>}
     <h3 className="font-bold">{detail.email}</h3>
     <p>Statut · {detail.status}</p>
     {detail.user && <p>Compte associé · {detail.user}</p>}
     {['superadmin','admin'].includes(role) && detail.status==='active' && (!detail.user || detail.accountInvitationPending) &&
       <button type="button" disabled={inviting} className="border px-3 py-2" onClick={invite}>
         {detail.accountInvitationPending?'Renvoyer l’invitation':'Créer ou associer un compte'}
       </button>}
     <form className="space-y-2" onSubmit={save}>
       {['name','community'].map(k=><label key={k} className="block">{k}<input className="border p-2 w-full"
         value={detail[k] || ''} onChange={e=>setDetail({...detail,[k]:e.target.value})}/></label>)}
       <label className="block">Langue<select className="border p-2" value={detail.language}
         onChange={e=>setDetail({...detail,language:e.target.value})}>{langs.map(l=><option key={l}>{l}</option>)}</select></label>
       <button className="bg-amber-500 px-3 py-2">Enregistrer</button>
     </form>
     {detail.status!=='unsubscribed' && <button className="border px-3 py-2" onClick={unsubscribe}>Désabonner</button>}
     <h3 className="font-bold">Notes</h3>
     {notes.map(n=><p key={n._id}>{n.text} · {new Date(n.createdAt).toLocaleDateString()}</p>)}
     <div className="flex gap-3"><button disabled={notesPage<=1} onClick={()=>setNotesPage(p=>p-1)}>Précédent</button>{notesPage}/{notesPages}<button disabled={notesPage>=notesPages} onClick={()=>setNotesPage(p=>p+1)}>Suivant</button></div>
     <form className="space-y-2" onSubmit={addNote}><label className="block">Nouvelle note<textarea required maxLength={2000}
       className="border p-2 w-full" value={note} onChange={e=>setNote(e.target.value)}/></label>
       <button className="border px-3 py-2">Ajouter une note</button></form>
   </Modal>}
 </section>;
}
