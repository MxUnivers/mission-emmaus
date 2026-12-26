import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../../../components/Modal';
import { apiFetch } from '../../../lib/api';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';

const labels={pending:'En attente',approved:'Approuvé',rejected:'Refusé'};
export default function AdminComments(){
  const [status,setStatus]=useState('pending'),[page,setPage]=useState(1),[pages,setPages]=useState(1);
  const [rows,setRows]=useState([]),[selected,setSelected]=useState(null),[message,setMessage]=useState(''),[content,setContent]=useState('');
  async function load(){
    const r=await apiFetch('/api/comments/moderation?page='+page+'&limit=20'+(status?'&status='+status:''));
    setRows(r.data);setPages(r.pagination.pages);
  }
  useAdminResourceUpdates('comments',()=>load().catch(e=>setMessage(e.message)));
  useEffect(()=>{load().catch(e=>setMessage(e.message));},[status,page]);
  async function moderate(next){
    try{
      await apiFetch('/api/comments/'+selected._id+'/status',{method:'PATCH',body:{status:next}});
      setSelected(null);await load();setMessage('Statut enregistré.');
    }catch(e){setMessage(e.message);}
  }
  async function saveContent(e){
    e.preventDefault();
    try{
      const updated=await apiFetch('/api/comments/'+selected._id+'/content',{method:'PATCH',body:{body:content}});
      setSelected(updated);await load();setMessage('Commentaire modifié.');
    }catch(error){setMessage(error.message);}
  }
  const path=row=>row.resourceType==='gallery'?'/gallery/'+row.resourceId:'/videos?video='+row.resourceId;
  return <section className="space-y-4"><h1 className="text-2xl font-bold">Modération des commentaires</h1>
    {message && <p role="status">{message}</p>}
    <label>Statut <select className="border p-2" value={status} onChange={e=>{setStatus(e.target.value);setPage(1);}}>
      <option value="">Tous</option>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}
    </select></label>
    {rows.map(row=><button key={row._id} className="block w-full text-left bg-white border p-3" onClick={()=>{setSelected(row);setContent(row.body);}}>
      {row.authorName} · {labels[row.status]} · {row.body.slice(0,80)}
    </button>)}
    <nav className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Précédent</button>{page}/{pages}
      <button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Suivant</button></nav>
    {selected && <Modal title="Commentaire" onClose={()=>setSelected(null)}>
      <p>{selected.authorName} · {labels[selected.status]}</p>
      <form onSubmit={saveContent} className="space-y-2"><label className="block">Texte du commentaire
        <textarea className="border p-2 w-full" required maxLength={1000} value={content} onChange={e=>setContent(e.target.value)}/></label>
        <button disabled={!content.trim() || content===selected.body} className="border px-3 py-2">Enregistrer le texte</button>
      </form>
      <Link to={path(selected)} className="underline" onClick={()=>setSelected(null)}>Voir le contenu</Link>
      <div className="flex gap-3">{['approved','rejected','pending'].filter(s=>s!==selected.status).map(s=>
        <button key={s} className="border px-3 py-2" onClick={()=>moderate(s)}>{labels[s]}</button>)}</div>
    </Modal>}
  </section>;
}
