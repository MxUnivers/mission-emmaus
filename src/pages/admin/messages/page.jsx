import Modal from '../../../components/Modal';
import { useConfirm } from '../../../components/ConfirmationProvider';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { useSearchParams } from 'react-router-dom';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';
export default function AdminMessages(){
 const confirmAction=useConfirm();
 const [params,setParams]=useSearchParams();const messageId=params.get('message');
 const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1),[status,setStatus]=useState(''),[selected,setSelected]=useState(null),[reply,setReply]=useState(''),[message,setMessage]=useState('');
 async function load(){const r=await apiFetch('/api/messages?page='+page+'&limit=20'+(status?'&status='+status:''));setRows(r.data);setPages(r.pagination.pages);}
 useAdminResourceUpdates('messages',()=>load().catch(e=>setMessage(e.message)));
 useEffect(()=>{load().catch(e=>setMessage(e.message));},[page,status]);
 useEffect(()=>{let live=true;if(!messageId)return()=>{live=false;};
   apiFetch('/api/messages/'+encodeURIComponent(messageId)).then(r=>{if(live){setSelected(r);setReply('');}})
     .catch(e=>{if(live)setMessage(e.message);});return()=>{live=false;};
 },[messageId]);
 function close(){setSelected(null);setReply('');if(messageId){const next=new URLSearchParams(params);next.delete('message');setParams(next,{replace:true});}}
 async function update(body){try{await apiFetch('/api/messages/'+selected._id,{method:'PUT',body});close();await load();setMessage('Message mis à jour.');}catch(e){setMessage(e.message);}}
 async function remove(){if(!await confirmAction({message:'Supprimer ce message ?',label:'Supprimer'}))return;try{await apiFetch('/api/messages/'+selected._id,{method:'DELETE'});close();await load();}catch(e){setMessage(e.message);}}
 return <section className="space-y-4"><h1 className="text-2xl font-bold">Messages de contact</h1>{message && <p role="status">{message}</p>}
 <select value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}>{['','new','replied','archived'].map(s=><option key={s} value={s}>{s || 'Tous'}</option>)}</select>
 {rows.map(r=><button key={r._id} className="block w-full text-left bg-white border p-3" onClick={()=>{setSelected(r);setReply('');}}>{r.name} · {r.subject} · {r.status}</button>)}
 <div className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(page-1)}>Précédent</button>{page}/{pages}<button disabled={page>=pages} onClick={()=>setPage(page+1)}>Suivant</button></div>
 {selected && <Modal title="Message de contact" onClose={close}><article className="bg-white border p-4 space-y-3"><button onClick={close}>Fermer</button><h2 className="font-bold">{selected.name} · {selected.email}</h2><p>{selected.phone} · {selected.subject}</p><p className="whitespace-pre-wrap">{selected.message}</p>
 {selected.imageUrl && <a href={selected.imageUrl} target="_blank" rel="noopener noreferrer" className="underline">Pièce jointe</a>}
 {selected.adminReply && <p>Réponse précédente · {selected.adminReply}</p>}
 <form onSubmit={e=>{e.preventDefault();update({adminReply:reply,status:'replied'});}}><textarea required className="border w-full p-2" value={reply} onChange={e=>setReply(e.target.value)}/><button className="bg-amber-500 px-3 py-2">Répondre par e-mail</button></form>
 <button onClick={()=>update({status:'archived'})}>Archiver</button> <button onClick={remove}>Supprimer</button></article></Modal>}
 </section>;
}
