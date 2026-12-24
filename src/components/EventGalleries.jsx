import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useTranslation } from '../hooks/useTranslation';
export default function EventGalleries({id}){
 const {lang}=useTranslation();const [rows,setRows]=useState([]);
 useEffect(()=>{let live=true;apiFetch('/api/gallery/folders?event='+encodeURIComponent(id)+'&published=true&limit=100',{lang}).then(r=>live&&setRows(r.data || [])).catch(()=>{});return()=>{live=false;};},[id,lang]);
 return rows.length>0 && <section className="p-6 max-w-5xl mx-auto"><h2 className="text-xl font-bold">Photos de l’événement</h2><div className="flex flex-wrap gap-4">{rows.map(r=><Link key={r._id} to={'/gallery/'+r._id} className="border p-3">{r.name} · {r.photoCount} photos</Link>)}</div></section>;
}
