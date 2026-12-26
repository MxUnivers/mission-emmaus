import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';
export default function AdminRequests(){
 const [type,setType]=useState('community-registrations'),[page,setPage]=useState(1),[pages,setPages]=useState(1),[rows,setRows]=useState([]),[selected,setSelected]=useState(null),[message,setMessage]=useState('');
 async function load(){const r=await apiFetch('/api/'+type+'?page='+page+'&limit=20');setRows(r.data);setPages(r.pagination.pages);}
 useAdminResourceUpdates('requests',()=>load().catch(e=>setMessage(e.message)));
 useEffect(()=>{load().catch(e=>setMessage(e.message));},[type,page]);
 async function update(status){try{await apiFetch('/api/'+type+'/'+selected._id+'/status',{method:'PATCH',body:{status}});setSelected(null);await load();setMessage('Statut enregistré.');}catch(e){setMessage(e.message);}}
 return <section className="space-y-4"><h1 className="text-2xl font-bold">Demandes et rendez-vous</h1>{message && <p role="status">{message}</p>}
 <select value={type} onChange={e=>{setType(e.target.value);setPage(1);setSelected(null);}}><option value="community-registrations">Communautés</option><option value="appointments">Programmes</option></select>
 {rows.map(r=><button key={r._id} className="block w-full text-left bg-white border p-3" onClick={()=>setSelected(r)}>{r.firstName} {r.lastName} · {r.status}</button>)}
 <div className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(page-1)}>Précédent</button>{page}/{pages}<button disabled={page>=pages} onClick={()=>setPage(page+1)}>Suivant</button></div>
 {selected && <article className="bg-white p-4 border space-y-2"><h2>{selected.firstName} {selected.lastName}</h2><p>{selected.email} · {selected.phone}</p><p>{selected.community?.name?.fr || selected.program?.title?.fr}</p><p>{selected.requestedAt} {selected.note || selected.extraInfo}</p>
 {(type==='appointments'?['pending','confirmed','rejected','completed']:['pending','accepted','rejected']).map(s=><button key={s} className="border px-2 mr-2" onClick={()=>update(s)}>{s}</button>)}</article>}
 </section>;
}

