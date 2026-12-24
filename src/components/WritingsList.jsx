import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useTranslation } from '../hooks/useTranslation';

export default function WritingsList({endpoint,title}){
  const {t,locale}=useTranslation();
  const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1),[error,setError]=useState('');
  useEffect(()=>{
    let live=true;
    apiFetch(endpoint+'?page='+page+'&limit=10').then(r=>{
      if(live){setRows(r.data);setPages(r.pagination.pages);setError('');}
    }).catch(e=>{if(live)setError(e.message);});
    return()=>{live=false;};
  },[endpoint,page]);
  const status={pending:'waiting',approved:'approved',rejected:'rejected'};
  return <section className="space-y-2">
    <h2 className="font-semibold">{title || t('comments.mine')}</h2>
    {error && <p role="status">{error}</p>}
    {!rows.length && !error && <p>{t('comments.none')}</p>}
    {rows.map(row=><article key={row._id} className="border rounded p-2">
      <Link className="underline" to={row.resourceType==='gallery'?'/gallery/'+row.resourceId:'/videos?video='+row.resourceId}>
        {row.resourceType==='gallery'?t('nav.gallery'):t('nav.videos')}
      </Link> · {t('comments.'+status[row.status])} · {new Date(row.createdAt).toLocaleDateString(locale)}
      <p className="whitespace-pre-wrap">{row.body}</p>
    </article>)}
    {pages>1 && <nav className="flex gap-3" aria-label="Pagination">
      <button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>{t('common.previous')}</button>{page}/{pages}
      <button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>{t('common.next')}</button>
    </nav>}
  </section>;
}
