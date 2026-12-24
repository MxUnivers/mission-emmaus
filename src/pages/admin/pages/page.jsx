import Modal from '../../../components/Modal';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { uploadImage, uploadFile } from '../../../lib/imagekit';
import { useTranslation } from '../../../hooks/useTranslation';
const langs=['fr','en','de','zh','es','it','pt'];
const pages=['home','about','communities','programs','events','gallery','videos','contact','footer','legal'];
const fields=['title','subtitle','content','content2','content3','ctaLabel','ctaLabel2'];
export default function AdminPages(){
 const {refreshContent}=useTranslation();
 const [rows,setRows]=useState([]),[form,setForm]=useState(null),[lang,setLang]=useState('fr'),[filter,setFilter]=useState('all');
 const [pageIndex,setPageIndex]=useState(1),[totalPages,setTotalPages]=useState(1);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[items,setItems]=useState([]),[attachments,setAttachments]=useState([]);
 async function load(){
   const r=await apiFetch('/api/pages?limit=20&page='+pageIndex+(filter==='all'?'':'&pageSlug='+encodeURIComponent(filter)),{lang:'raw'});
   setRows(r.data);setTotalPages(r.pagination.pages);
 }
 useEffect(()=>{load().catch(e=>setMessage(e.message));},[pageIndex,filter]);
 function edit(row){setForm(row?{...row}:{key:'',page:filter==='all'?'home':filter,section:'',isPublished:true});setItems(row?.items || []);setAttachments(row?.attachments || []);setMessage('');}
 async function openBlock(key,page,section){
   try{edit(await apiFetch('/api/pages/'+encodeURIComponent(key),{lang:'raw'}));}
   catch(e){if(e.status===404)edit({key,page,section,isPublished:true});else setMessage(e.message);}
 }
 function hero(p){openBlock(p+'.hero',p,'hero');}
 function change(k,v){setForm(f=>({...f,[k]:v}));}
 function tr(v,text){return {...(v && typeof v==='object'?v:{}),[lang]:text};}
 async function upload(file,attachment){if(!file)return;setBusy(true);try{const url=attachment?await uploadFile(file):await uploadImage(file);if(attachment)setAttachments(a=>[...a,{url,label:{fr:file.name}}]);else change('image',url);}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 async function save(e){e.preventDefault();setBusy(true);try{
   const {_id,__v,createdAt,updatedAt,...body}=form;
   await apiFetch('/api/pages/'+encodeURIComponent(form.key),{method:'PUT',body:{...body,items,attachments}});
   setForm(null);setMessage('Contenu enregistré.');refreshContent();await load();
 }catch(e){setMessage(e.message);}finally{setBusy(false);}}
 return <section className="p-4 max-w-4xl mx-auto space-y-4"><h1 className="text-2xl font-bold">Contenus des pages</h1>{message && <p role="status">{message}</p>}
 <><select className="border p-2" value={filter} onChange={e=>{setFilter(e.target.value);setPageIndex(1);}}><option value="all">Toutes les pages</option>{pages.map(p=><option key={p}>{p}</option>)}</select>
 <button className="bg-amber-500 px-3 py-2" onClick={()=>edit(null)}>Ajouter un bloc</button>
 {["privacy","terms"].map(k=><button key={k} className="border px-2" onClick={()=>openBlock('legal.'+k,'legal',k)}>Gérer {k}</button>)}
 {pages.filter(p=>filter==='all'||p===filter).map(p=><button key={p} className="block border p-2" onClick={()=>hero(p)}>Gérer la bannière {p}</button>)}
 {rows.map(r=><button key={r.key} onClick={()=>edit(r)} className="block w-full text-left bg-white p-3 border rounded">{r.key} · {r.title?.fr || ''} {r.isPublished?'':'· masqué'}</button>)}
 <div className="flex gap-3"><button disabled={pageIndex===1} onClick={()=>setPageIndex(p=>p-1)}>Précédent</button>{pageIndex}/{totalPages}<button disabled={pageIndex>=totalPages} onClick={()=>setPageIndex(p=>p+1)}>Suivant</button></div></>
 {form && <Modal title="Contenu de page" onClose={()=>setForm(null)}><form onSubmit={save} className="space-y-3 bg-white p-4 rounded">
 {['key','page','section'].map(k=><label key={k} className="block">{k}<input className="border p-2 w-full" required={k!=='section'} disabled={k==='key' && !!form._id} value={form[k] || ''} onChange={e=>change(k,e.target.value)}/></label>)}
 <label className="block">Ordre<input type="number" className="border p-2 w-full" value={form.order || 0} onChange={e=>change('order',Number(e.target.value))}/></label>
 <div className="flex flex-wrap gap-1">{langs.map(l=><button type="button" key={l} className={'border px-3 '+(lang===l?'bg-amber-200':'')} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div>
 {fields.map(k=><label key={k} className="block">{k} ({lang})<textarea className="border p-2 w-full" value={form[k]?.[lang] || ''} onChange={e=>change(k,tr(form[k],e.target.value))}/></label>)}
 {['image','imageAlt','ctaLink','ctaLink2'].map(k=><label key={k} className="block">{k}<input className="border p-2 w-full" value={form[k] || ''} onChange={e=>change(k,e.target.value)}/>{k==='image' && <><input type="file" accept="image/*" disabled={busy} onChange={e=>upload(e.target.files[0],false)}/>{form.image && <img src={form.image} alt="" className="h-24 object-contain"/>}</>}</label>)}
 <h2 className="font-bold">Éléments de liste ({lang})</h2>
 {items.map((item,i)=><div key={i} className="border p-2">{['title','text'].map(k=><label key={k} className="block">{k}<textarea className="border w-full" value={item[k]?.[lang] || ''} onChange={e=>setItems(a=>a.map((v,n)=>n===i?{...v,[k]:tr(v[k],e.target.value)}:v))}/></label>)}<button type="button" onClick={()=>setItems(a=>a.filter((_,n)=>n!==i))}>Retirer</button></div>)}
 <button type="button" onClick={()=>setItems(a=>[...a,{}])}>Ajouter un élément</button>
 <h2 className="font-bold">Fichiers</h2><input type="file" disabled={busy} onChange={e=>upload(e.target.files[0],true)}/>
 {attachments.map((a,i)=><div key={i} className="border p-2"><input className="border w-full" placeholder="Libellé" value={a.label?.[lang] || ''} onChange={e=>setAttachments(list=>list.map((v,n)=>n===i?{...v,label:tr(v.label,e.target.value)}:v))}/><input className="border w-full" type="url" value={a.url} onChange={e=>setAttachments(list=>list.map((v,n)=>n===i?{...v,url:e.target.value}:v))}/><button type="button" onClick={()=>setAttachments(list=>list.filter((_,n)=>n!==i))}>Retirer</button></div>)}
 <label><input type="checkbox" checked={form.isPublished!==false} onChange={e=>change('isPublished',e.target.checked)}/> Publié</label>
 <div className="flex gap-3"><button disabled={busy} className="bg-amber-500 px-4 py-2">Enregistrer</button><button type="button" onClick={()=>setForm(null)}>Annuler</button></div>
 </form></Modal>}</section>;
}

