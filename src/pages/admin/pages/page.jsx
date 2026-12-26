import Modal from '../../../components/Modal';
import LanguageTabs from '../../../components/LanguageTabs';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { uploadImage, uploadFile } from '../../../lib/imagekit';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';
const langs=['fr','en','de','zh','es','it','pt'];
const pages=['home','about','communities','programs','events','gallery','videos','contact','footer','legal'];
const fields=['title','subtitle','content','content2','content3','ctaLabel','ctaLabel2'];
const sections={
 home:[['pastor','Message pastoral'],['cta','Invitation']],
 about:[['history','Histoire'],['vision','Vision'],['mission','Mission'],['pastor','Pasteur'],['goals','Objectifs'],['face-to-face','Face-à-face']],
 communities:[['intro','Introduction'],['cta','Invitation']],
 programs:[['cta','Invitation']],videos:[['subscribe','Abonnement']],
 contact:[['info','Informations'],['map','Carte']],footer:[['about','Présentation']]
};
const values=[['love','Amour'],['word','Parole'],['community','Communauté'],['service','Service'],['mission','Mission'],['excellence','Excellence']];
export default function AdminPages(){
 const {refreshContent}=useTranslation();
 const [rows,setRows]=useState([]),[form,setForm]=useState(null),[lang,setLang]=useState('fr'),[filter,setFilter]=useState('all');
 const [pageIndex,setPageIndex]=useState(1),[totalPages,setTotalPages]=useState(1);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[items,setItems]=useState([]),[attachments,setAttachments]=useState([]);
 async function load(){
   const r=await apiFetch('/api/pages?limit=20&page='+pageIndex+(filter==='all'?'':'&pageSlug='+encodeURIComponent(filter)),{lang:'raw'});
   setRows(r.data);setTotalPages(r.pagination.pages);
 }
 useAdminResourceUpdates('pages',()=>load().catch(e=>setMessage(e.message)));
 useEffect(()=>{load().catch(e=>setMessage(e.message));},[pageIndex,filter]);
 function edit(row){setForm(row?{...row}:{key:'',page:filter==='all'?'home':filter,section:'',isPublished:true});setItems(row?.items || []);setAttachments(row?.attachments || []);setMessage('');}
 async function openBlock(key,page,section,defaults={}){
   try{edit(await apiFetch('/api/pages/'+encodeURIComponent(key),{lang:'raw'}));}
   catch(e){if(e.status===404)edit({key,page,section,isPublished:true,...defaults});else setMessage(e.message);}
 }
 function hero(p){openBlock(p+'.hero',p,'hero');}
 function change(k,v){setForm(f=>({...f,[k]:v,...(/^cta(Label|Link)/.test(k)?{customActions:true}:{})}));}
 function tr(v,text){return {...(v && typeof v==='object'?v:{}),[lang]:text};}
 async function upload(file,attachment){if(!file)return;setBusy(true);try{const url=attachment?await uploadFile(file):await uploadImage(file);if(attachment)setAttachments(a=>[...a,{url,label:{fr:file.name}}]);else change('image',url);}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 async function uploadItem(file,index){if(!file)return;setBusy(true);try{const image=await uploadImage(file);setItems(a=>a.map((v,n)=>n===index?{...v,image}:v));}catch(e){setMessage(e.message);}finally{setBusy(false);}}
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
 <details className="border rounded p-3"><summary className="cursor-pointer font-semibold">Sections des pages</summary>
 {Object.entries(sections).filter(([p])=>filter==='all'||filter===p).map(([p,entries])=><div key={p} className="mt-3 space-y-2">
   <h2 className="font-semibold">{p}</h2><div className="flex flex-wrap gap-2">{entries.map(([key,label])=><button key={key} className="border px-3 py-1"
     onClick={()=>openBlock(p+'.'+key,p,key,key==='face-to-face'?{isPublished:false,title:{fr:'Face-à-face',en:'Face to face',de:'Im Gespräch',zh:'面对面',es:'Cara a cara',it:'A tu per tu',pt:'Cara a cara'}}:{})}>Gérer {label}</button>)}</div>
   {p==='about' && <div className="flex flex-wrap gap-2">{values.map(([key,label])=><button key={key} className="border px-3 py-1"
     onClick={()=>openBlock('about.values.'+key,'about','values')}>Valeur {label}</button>)}
     <button className="border px-3 py-1" onClick={()=>openBlock('about.values.valeur-'+Date.now().toString(36),'about','values')}>Ajouter une valeur</button></div>}
 </div>)}
 </details>
 {rows.map(r=><button key={r.key} onClick={()=>edit(r)} className="block w-full text-left bg-white p-3 border rounded">{r.key} · {r.title?.fr || ''} {r.isPublished?'':'· masqué'}</button>)}
 <div className="flex gap-3"><button disabled={pageIndex===1} onClick={()=>setPageIndex(p=>p-1)}>Précédent</button>{pageIndex}/{totalPages}<button disabled={pageIndex>=totalPages} onClick={()=>setPageIndex(p=>p+1)}>Suivant</button></div></>
 {form && <Modal title="Contenu de page" onClose={()=>setForm(null)}><form onSubmit={save} className="space-y-3 bg-white p-4 rounded">
 {['key','page','section'].map(k=><label key={k} className="block">{k}<input className="border p-2 w-full" required={k!=='section'} disabled={k==='key' && !!form._id} value={form[k] || ''} onChange={e=>change(k,e.target.value)}/></label>)}
 <label className="block">Ordre<input type="number" className="border p-2 w-full" value={form.order || 0} onChange={e=>change('order',Number(e.target.value))}/></label>
 <LanguageTabs codes={langs} value={lang} onChange={setLang}/>
 {fields.map(k=><label key={k} className="block">{k} ({lang})<textarea aria-label={`${k} (${lang})`} className="border p-2 w-full" value={form[k]?.[lang] || ''} onChange={e=>change(k,tr(form[k],e.target.value))}/></label>)}
 {['image','imageAlt','ctaLink','ctaLink2'].map(k=><label key={k} className="block">{k}<input className="border p-2 w-full" value={form[k] || ''} onChange={e=>change(k,e.target.value)}/>{k==='image' && <><input type="file" accept="image/*" disabled={busy} onChange={e=>upload(e.target.files[0],false)}/>{form.image && <img src={form.image} alt="" className="h-24 object-contain"/>}</>}</label>)}
 <label className="block"><input type="checkbox" checked={!!form.customActions} onChange={e=>change('customActions',e.target.checked)}/> Utiliser uniquement les actions renseignées dans ce bloc</label>
 <h2 className="font-bold">Éléments de liste ({lang})</h2>
 {items.map((item,i)=><div key={i} className="border p-2">{['title','text'].map(k=><label key={k} className="block">{k}<textarea className="border w-full" value={item[k]?.[lang] || ''} onChange={e=>setItems(a=>a.map((v,n)=>n===i?{...v,[k]:tr(v[k],e.target.value)}:v))}/></label>)}
 <label className="block">Image de l’élément<input className="border w-full" value={item.image || ''} onChange={e=>setItems(a=>a.map((v,n)=>n===i?{...v,image:e.target.value}:v))}/>
 <input type="file" accept="image/*" disabled={busy} onChange={e=>uploadItem(e.target.files[0],i)}/></label>
 {item.image && <img src={item.image} alt="" className="h-20 object-contain"/>}
 <button type="button" disabled={busy} onClick={()=>setItems(a=>a.filter((_,n)=>n!==i))}>Retirer</button></div>)}
 <button type="button" onClick={()=>setItems(a=>[...a,{}])}>Ajouter un élément</button>
 <h2 className="font-bold">Fichiers</h2><input type="file" disabled={busy} onChange={e=>upload(e.target.files[0],true)}/>
 {attachments.map((a,i)=><div key={i} className="border p-2"><input className="border w-full" placeholder="Libellé" value={a.label?.[lang] || ''} onChange={e=>setAttachments(list=>list.map((v,n)=>n===i?{...v,label:tr(v.label,e.target.value)}:v))}/><input className="border w-full" type="url" value={a.url} onChange={e=>setAttachments(list=>list.map((v,n)=>n===i?{...v,url:e.target.value}:v))}/><button type="button" onClick={()=>setAttachments(list=>list.filter((_,n)=>n!==i))}>Retirer</button></div>)}
 <label><input type="checkbox" checked={form.isPublished!==false} onChange={e=>change('isPublished',e.target.checked)}/> Publié</label>
 <div className="flex gap-3"><button disabled={busy} className="bg-amber-500 px-4 py-2">Enregistrer</button><button type="button" onClick={()=>setForm(null)}>Annuler</button></div>
 </form></Modal>}</section>;
}

