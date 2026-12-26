import Modal from '../../../components/Modal';
import AdminThumbnail from '../../../components/AdminThumbnail';
import LanguageTabs from '../../../components/LanguageTabs';
import PhotoViewer from '../../../components/PhotoViewer';
import { useConfirm } from '../../../components/ConfirmationProvider';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { uploadImage } from '../../../lib/imagekit';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';
const langs=['fr','en','de','zh','es','it','pt'];
export default function AdminGallery(){
 const confirmAction=useConfirm();
 const [folders,setFolders]=useState([]),[events,setEvents]=useState([]),[selected,setSelected]=useState(null),[images,setImages]=useState([]),[imageEditing,setImageEditing]=useState(null);
 const [page,setPage]=useState(1),[pages,setPages]=useState(1),[editing,setEditing]=useState(null),[lang,setLang]=useState('fr'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [previewIndex,setPreviewIndex]=useState(null);
 async function load(){const r=await apiFetch('/api/gallery/folders?page='+page+'&limit=15',{lang:'raw'});setFolders(r.data);setPages(r.pagination.pages);}
 async function loadEvents(){let p=1,n=1,out=[];while(p<=n){const r=await apiFetch('/api/events?page='+p+'&limit=100',{lang:'fr'});out.push(...r.data);n=r.pagination.pages;p++;}setEvents(out);}
 async function photos(id){const r=await apiFetch('/api/gallery/folders/'+id,{lang:'raw'});setImages(r.images || []);}
 useAdminResourceUpdates(['gallery','events'],()=>{
   load().catch(e=>setMessage(e.message));loadEvents().catch(e=>setMessage(e.message));
   if(selected)photos(selected._id).catch(e=>setMessage(e.message));
 });
 useEffect(()=>{load().catch(e=>setMessage(e.message));},[page]);
 useEffect(()=>{loadEvents().catch(e=>setMessage(e.message));},[]);
 async function run(fn){setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 function open(f){setSelected(f);run(()=>photos(f._id));}
 function edit(f){setEditing(f?{...f}:{name:{},description:{},event:null,isPublished:true,order:100});setLang('fr');}
 async function save(e){e.preventDefault();await run(async()=>{const {_id, name,description,event,coverImage,isPublished,order}=editing;await apiFetch('/api/gallery/folders'+(_id?'/'+_id:''),{method:_id?'PUT':'POST',body:{name,description,event:event || null,coverImage,isPublished,order}});setEditing(null);await load();});}
 async function removeFolder(f){if(!await confirmAction({message:'Supprimer cette galerie et ses photos ?',image:f.coverImage,label:'Supprimer'}))return;await run(async()=>{await apiFetch('/api/gallery/folders/'+f._id,{method:'DELETE'});await load();});}
 async function addFiles(e){const files=Array.from(e.target.files || []);e.target.value='';if(files.length+images.length>10){setMessage('Maximum 10 photos par galerie.');return;}
 await run(async()=>{try{let order=Math.max(-1,...images.map(i=>i.order ?? 0))+1;for(const file of files){const imageUrl=await uploadImage(file);await apiFetch('/api/gallery/images',{method:'POST',body:{folder:selected._id,imageUrl,order:order++}});}}finally{await photos(selected._id);await load();}});}
 async function removeImage(img){if(!await confirmAction({message:'Supprimer cette photo de la galerie ?',image:img.imageUrl,label:'Supprimer'}))return;await run(async()=>{await apiFetch('/api/gallery/images/'+img._id,{method:'DELETE'});await photos(selected._id);await load();});}
 async function saveCaption(e){e.preventDefault();await run(async()=>{await apiFetch('/api/gallery/images/'+imageEditing._id,{method:'PUT',body:{caption:imageEditing.caption || {},description:imageEditing.description || {},order:imageEditing.order ?? 0}});setImageEditing(null);await photos(selected._id);});}
 async function movePhoto(index,step){
   const next=index+step;if(next<0 || next>=images.length)return;
   const reordered=[...images];[reordered[index],reordered[next]]=[reordered[next],reordered[index]];
   await run(async()=>{await apiFetch('/api/gallery/folders/'+selected._id+'/image-order',{method:'PUT',body:{ids:reordered.map(i=>i._id)}});await photos(selected._id);});
 }
 async function cover(img){await run(async()=>{await apiFetch('/api/gallery/folders/'+selected._id,{method:'PUT',body:{coverImage:img.imageUrl}});await load();setMessage('Couverture enregistrée.');});}
 return <section className="space-y-4"><h1 className="text-2xl font-bold">Gestion des galeries</h1>{message && <p role="status">{message}</p>}
 {selected ? <><button onClick={()=>{setSelected(null);setImages([]);}}>← Galeries</button><h2 className="text-xl">{selected.name?.fr} · {images.length}/10 photos</h2>
 <label className="block">Ajouter des photos via ImageKit<input type="file" accept="image/*" multiple disabled={busy || images.length>=10} onChange={addFiles}/></label>
 <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{images.map((i,index)=><div key={i._id} className="rounded-lg border bg-white p-2">
 <button type="button" className="block w-full" aria-label={'Ouvrir la photo '+(index+1)} onClick={()=>setPreviewIndex(index)}><img src={i.imageUrl} alt={i.caption?.fr || ''} className="aspect-square object-cover w-full rounded"/></button>
 <div className="flex flex-wrap gap-2 py-2"><button type="button" disabled={busy || index===0} onClick={()=>movePhoto(index,-1)} aria-label={'Monter la photo '+(index+1)}>↑</button>
 <button type="button" disabled={busy || index===images.length-1} onClick={()=>movePhoto(index,1)} aria-label={'Descendre la photo '+(index+1)}>↓</button>
 <button onClick={()=>{setImageEditing({...i});setLang('fr');}}>Légende</button><button onClick={()=>cover(i)}>Couverture</button><button disabled={busy} onClick={()=>removeImage(i)}>Supprimer</button></div></div>)}</div>
 </> : <><button className="rounded bg-amber-500 px-3 py-2" onClick={()=>edit(null)}>+ Créer une galerie</button>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{folders.map(f=><article key={f._id} className="overflow-hidden rounded-xl border bg-white shadow-sm">
 <button className="block w-full text-left" onClick={()=>open(f)}>
 <AdminThumbnail src={f.coverImage} className="h-36 w-full rounded-none"/>
 <span className="block p-3 font-semibold">{f.name?.fr} · {f.photoCount}/10</span></button>
 <div className="flex gap-3 px-3 pb-3"><button className="rounded border px-3 py-1" onClick={()=>edit(f)}>Modifier</button><button className="rounded border px-3 py-1 text-red-700" disabled={busy} onClick={()=>removeFolder(f)}>Supprimer</button></div></article>)}</div>
 <div className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(page-1)}>Précédent</button>{page}/{pages}<button disabled={page>=pages} onClick={()=>setPage(page+1)}>Suivant</button></div></>}
 {imageEditing && <Modal title="Photo" onClose={()=>setImageEditing(null)}><form onSubmit={saveCaption} className="space-y-3">
 <LanguageTabs codes={langs} value={lang} onChange={setLang}/>
 <label className="block">Ordre<input type="number" min="0" max="9999" className="border p-2" value={imageEditing.order ?? 0} onChange={e=>setImageEditing({...imageEditing,order:Number(e.target.value)})}/></label>
 {['caption','description'].map(k=><label key={k} className="block">{k} ({lang})<textarea className="border p-2 w-full" value={imageEditing[k]?.[lang] || ''} onChange={e=>setImageEditing({...imageEditing,[k]:{...imageEditing[k],[lang]:e.target.value}})}/></label>)}
 <button disabled={busy} className="bg-amber-500 px-3 py-2">Enregistrer</button></form></Modal>}
 {editing && <Modal title="Galerie" onClose={()=>setEditing(null)}><form onSubmit={save} className="space-y-3 bg-white p-4 border"><LanguageTabs codes={langs} value={lang} onChange={setLang}/>
 {['name','description'].map(k=><label className="block" key={k}>{k} ({lang})<input required={k==='name' && lang==='fr'} className="border p-2 w-full" value={editing[k]?.[lang] || ''} onChange={e=>setEditing({...editing,[k]:{...editing[k],[lang]:e.target.value}})}/></label>)}
 <label className="block">Événement<select className="border p-2" value={editing.event || ''} onChange={e=>setEditing({...editing,event:e.target.value})}><option value="">Aucun</option>{events.map(v=><option key={v._id} value={v._id}>{v.title}</option>)}</select></label>
 <label className="block">Ordre de la galerie<input type="number" min="0" max="9999" className="border p-2" value={editing.order ?? 0} onChange={e=>setEditing({...editing,order:Number(e.target.value)})}/></label>
 <label><input type="checkbox" checked={editing.isPublished!==false} onChange={e=>setEditing({...editing,isPublished:e.target.checked})}/> Publiée</label>
 <button disabled={busy}>Enregistrer</button> <button type="button" onClick={()=>setEditing(null)}>Annuler</button></form></Modal>}
 {previewIndex!==null && <PhotoViewer photos={images.map(i=>({...i,caption:i.caption?.fr || ''}))} index={previewIndex}
   onChange={setPreviewIndex} onClose={()=>setPreviewIndex(null)} title={selected?.name?.fr || 'Photos'}/>}
 </section>;
}
