import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useTranslation } from '../hooks/useTranslation';
import { useAdminResourceUpdates } from '../hooks/useAdminResourceUpdates';

export default function WritingsList({endpoint,title,editable=false}){
  const {t,locale}=useTranslation();
  const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1),[error,setError]=useState('');
  const [editing,setEditing]=useState(null),[draft,setDraft]=useState(''),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false);
  useAdminResourceUpdates(editable?'comments':[],()=>setRevision(v=>v+1));
  useEffect(()=>{
    let live=true;
    apiFetch(endpoint+'?page='+page+'&limit=10').then(r=>{
      if(live){setRows(r.data);setPages(r.pagination.pages);setError('');}
    }).catch(e=>{if(live)setError(e.message);});
    return()=>{live=false;};
  },[endpoint,page,revision]);
  async function save(e){
    e.preventDefault();setBusy(true);setError('');
    try{
      const updated=await apiFetch('/api/comments/'+editing+'/content',{method:'PATCH',body:{body:draft}});
      setRows(items=>items.map(item=>item._id===editing?{...item,body:updated.body}:item));
      setEditing(null);setDraft('');
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const status={pending:'waiting',approved:'approved',rejected:'rejected'};
  return <section className="space-y-2">
    <h2 className="font-semibold">{title || t('comments.mine')}</h2>
    {error && <p role="status">{error}</p>}
    {!rows.length && !error && <p>{t('comments.none')}</p>}
    {rows.map(row=><article key={row._id} className="border rounded p-2">
      <Link className="underline" to={row.resourceType==='gallery'?'/gallery/'+row.resourceId:'/videos?video='+row.resourceId}>
        {row.resourceType==='gallery'?t('nav.gallery'):t('nav.videos')}
      </Link> · {t('comments.'+status[row.status])} · {new Date(row.createdAt).toLocaleDateString(locale)}
      {editing===row._id ? <form onSubmit={save} className="space-y-2">
        <label className="block">Texte de l’écrit<textarea required maxLength={1000}
          className="border p-2 w-full" value={draft} onChange={e=>setDraft(e.target.value)}/></label>
        <button disabled={busy || !draft.trim()} className="border px-3 py-1">Enregistrer</button>
        <button type="button" onClick={()=>{setEditing(null);setError('');}} className="ml-2 border px-3 py-1">Annuler</button>
      </form> : <>
        <p className="whitespace-pre-wrap">{row.body}</p>
        {editable && <button type="button" className="border px-3 py-1" onClick={()=>{setEditing(row._id);setDraft(row.body);setError('');}}>Modifier cet écrit</button>}
      </>}
    </article>)}
    {pages>1 && <nav className="flex gap-3" aria-label="Pagination">
      <button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>{t('common.previous')}</button>{page}/{pages}
      <button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>{t('common.next')}</button>
    </nav>}
  </section>;
}
