import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from '../hooks/useTranslation';

export default function ContentComments({type,id}){
  const {user}=useAuth();const {t,locale}=useTranslation();
  const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1);
  const [name,setName]=useState(''),[body,setBody]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  useEffect(()=>{
    let live=true;
    apiFetch('/api/comments?resourceType='+encodeURIComponent(type)+'&resourceId='+encodeURIComponent(id)+'&page='+page+'&limit=10',{anonymous:true})
      .then(r=>{if(live){setRows(r.data);setPages(r.pagination.pages);}})
      .catch(e=>{if(live)setMessage(e.message);});
    return()=>{live=false;};
  },[type,id,page]);
  async function submit(e){
    e.preventDefault();setBusy(true);setMessage('');
    try{
      await apiFetch('/api/comments',{method:'POST',body:{resourceType:type,resourceId:id,authorName:name,body}});
      setBody('');setMessage(t('comments.pending'));
    }catch(error){setMessage(error.message);}finally{setBusy(false);}
  }
  return <section className="max-w-4xl mx-auto px-5 py-8 space-y-4">
    <h2 className="text-xl font-bold">{t('comments.title')}</h2>
    {!rows.length && <p className="text-sm text-gray-600">{t('comments.empty')}</p>}
    {rows.map(row=><article key={row._id} className="border rounded p-3">
      <p className="font-medium">{row.authorName} · {new Date(row.createdAt).toLocaleDateString(locale)}</p>
      <p className="whitespace-pre-wrap">{row.body}</p>
      {row.editedAt && <p className="text-xs text-gray-500">{t('comments.edited')}</p>}
    </article>)}
    {pages>1 && <nav className="flex gap-3" aria-label="Pagination">
      <button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>{t('common.previous')}</button>{page}/{pages}
      <button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>{t('common.next')}</button>
    </nav>}
    <form onSubmit={submit} className="space-y-2">
      <h3 className="font-semibold">{t('comments.write')}</h3>
      {!user && <label className="block">{t('common.name')}
        <input required maxLength={120} className="border p-2 w-full" value={name} onChange={e=>setName(e.target.value)}/></label>}
      <label className="block">{t('common.message')}
        <textarea required maxLength={1000} className="border p-2 w-full" value={body} onChange={e=>setBody(e.target.value)}/></label>
      <button disabled={busy} className="bg-amber-500 rounded px-4 py-2">{t('common.send')}</button>
    </form>
    {message && <p role="status">{message}</p>}
  </section>;
}
