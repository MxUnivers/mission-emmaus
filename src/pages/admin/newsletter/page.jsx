import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
export default function AdminNewsletter(){
 const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1),[message,setMessage]=useState(''),[subject,setSubject]=useState(''),[text,setText]=useState(''),[selected,setSelected]=useState([]);
 useEffect(()=>{apiFetch('/api/newsletter?page='+page+'&limit=20').then(r=>{setRows(r.data);setPages(r.pagination.pages);}).catch(e=>setMessage(e.message));},[page]);
 async function send(e){e.preventDefault();if(!confirm('Mettre ces e-mails en file d’envoi ?'))return;try{const r=await apiFetch('/api/newsletter/broadcast',{method:'POST',body:{subject,text,...(selected.length?{subscriberIds:selected}:{})}});setMessage(r.queued+' e-mails en attente.');setSelected([]);}catch(e){setMessage(e.message);}}
 return <section className="space-y-4"><h1 className="text-2xl font-bold">Abonnés à la newsletter</h1>{message && <p role="status">{message}</p>}
 {rows.map(r=><label key={r._id} className="block border p-2 bg-white"><input type="checkbox" disabled={r.status!=='active'} checked={selected.includes(r._id)} onChange={e=>setSelected(e.target.checked?[...selected,r._id]:selected.filter(id=>id!==r._id))}/> {r.email} · {r.name} · {r.community} · {r.status}</label>)}
 <div className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(page-1)}>Précédent</button>{page}/{pages}<button disabled={page>=pages} onClick={()=>setPage(page+1)}>Suivant</button></div>
 <form onSubmit={send} className="bg-white p-4 space-y-2"><h2 className="font-bold">Relancer {selected.length? 'la sélection':'tous les abonnés actifs'}</h2><input required placeholder="Objet" className="border p-2 w-full" value={subject} onChange={e=>setSubject(e.target.value)}/><textarea required placeholder="Message" className="border p-2 w-full" value={text} onChange={e=>setText(e.target.value)}/><button className="bg-amber-500 px-4 py-2">Envoyer</button></form></section>;
}

