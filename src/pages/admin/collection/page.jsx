import Modal from '../../../components/Modal';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch } from '../../../lib/api';
import { uploadImage, uploadVideo } from '../../../lib/imagekit';
const definitions={
 events:{label:'Événements',fields:['title*','description*','program*','location*','date:date','startTime','endTime','category','image:image','videoUrl:video']},
 programs:{label:'Programmes',fields:['title*','description*','location*','day*','startTime','endTime','category','image:image','appointmentEnabled:bool']},
 communities:{label:'Communautés',fields:['name*','description*','day*','leader','time','image:image','registrationEnabled:bool','socialLinks.facebook:optionalUrl','socialLinks.instagram:optionalUrl','socialLinks.youtube:optionalUrl','socialLinks.whatsapp:optionalUrl']},
 testimonials:{label:'Témoignages',fields:['name','role*','content*','avatar:image','sortOrder']},
 videos:{label:'Vidéos',fields:['title*','description*','videoUrl:video','thumbnail:image','category','date:date']}
};
const langs=['fr','en','de','zh','es','it','pt'];
export default function AdminCollection({resource}){
  const def=definitions[resource];const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1),[form,setForm]=useState(null),[lang,setLang]=useState('fr'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  async function load(){const r=await apiFetch('/api/'+resource+'?page='+page+'&limit=15',{lang:'raw'});setRows(r.data);setPages(r.pagination.pages);}
  useEffect(()=>{load().catch(e=>setMessage(e.message));},[resource,page]);
  function edit(row){setForm(row ? {...row} : {isPublished:true,isActive:true,appointmentEnabled:false,registrationEnabled:true});setMessage('');}
  function set(k,v){setForm(f=>{if(!k.includes('.'))return {...f,[k]:v};const [a,b]=k.split('.');return {...f,[a]:{...f[a],[b]:v}};});}
  function get(k){return k.split('.').reduce((v,p)=>v?.[p],form);}
  async function save(e){e.preventDefault();setBusy(true);try{
    const {_id,createdAt,updatedAt,__v,...body}=form;
    await apiFetch('/api/'+resource+(_id?'/'+_id:''),{method:_id?'PUT':'POST',body});
    setForm(null);setMessage('Enregistré.');await load();
  }catch(e){setMessage(e.message);}finally{setBusy(false);}}
  async function remove(row){if(!confirm('Archiver cet élément ?'))return;try{await apiFetch('/api/'+resource+'/'+row._id,{method:'DELETE'});setForm(null);await load();}catch(e){setMessage(e.message);}}
  async function upload(k,file,video=false){if(!file)return;setBusy(true);try{set(k,await (video?uploadVideo(file):uploadImage(file)));}catch(e){setMessage(e.message);}finally{setBusy(false);}}
  return <section className="space-y-4"><h1 className="text-2xl font-bold">{def.label}</h1>{message && <p role="status">{message}</p>}
    {form && <Modal title={def.label} onClose={()=>setForm(null)}><form onSubmit={save} className="bg-white border rounded p-4 space-y-3 max-w-3xl">
      <div className="flex flex-wrap gap-1">{langs.map(l=><button type="button" key={l} className={'px-3 py-1 border '+(l===lang?'bg-amber-200':'')} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div>
      {def.fields.map(spec=>{const [raw,type]=spec.split(':');const tr=raw.endsWith('*');const k=tr?raw.slice(0,-1):raw;
        if(tr)return <label key={k} className="block">{k} ({lang})<textarea className="border p-2 w-full" required={lang==='fr' && ['title','name'].includes(k)} value={typeof form[k]==='object' ? form[k]?.[lang] || '' : ''} onChange={e=>set(k,{...(typeof form[k]==='object'?form[k]:{}),[lang]:e.target.value})}/></label>;
        if(type==='bool')return <label key={k}><input type="checkbox" checked={form[k]!==false} onChange={e=>set(k,e.target.checked)}/> {k}</label>;
        return <label key={k} className="block">{k}<input className="border p-2 w-full" type={type==='date'?'date':['url','optionalUrl','video'].includes(type)?'url':'text'} required={['date','url'].includes(type) || (type==='video' && resource==='videos')} value={type==='date'?(get(k)||'').slice(0,10):get(k) || ''} onChange={e=>set(k,e.target.value)}/>
        {type==='video' && <input type="file" accept="video/*" disabled={busy} onChange={e=>upload(k,e.target.files[0],true)}/>}
        {type==='image' && <><input type="file" accept="image/*" disabled={busy} onChange={e=>upload(k,e.target.files[0])}/>{form[k] && <img src={form[k]} alt="" className="h-20 object-contain"/>}</>}</label>;
      })}
      {resource==='testimonials'? <label><input type="checkbox" checked={form.isActive!==false} onChange={e=>set('isActive',e.target.checked)}/> Actif</label> : <label><input type="checkbox" checked={form.isPublished!==false} onChange={e=>set('isPublished',e.target.checked)}/> Publié</label>}
      <div className="flex gap-3"><button disabled={busy} className="bg-amber-500 px-4 py-2">Enregistrer</button><button type="button" onClick={()=>setForm(null)}>Annuler</button></div>
    </form></Modal>}<><button onClick={()=>edit(null)} className="bg-amber-500 px-4 py-2">Ajouter</button>
      {rows.map(r=><article key={r._id} className="bg-white border p-3 flex justify-between gap-3"><span>{r.title?.fr || r.name?.fr || r.name || r._id}</span><span className="flex gap-3"><button onClick={()=>edit(r)}>Modifier</button><button onClick={()=>remove(r)}>Archiver</button></span></article>)}
      <div className="flex gap-3 items-center"><button disabled={page<=1} onClick={()=>setPage(page-1)}>Précédent</button><span>{page}/{pages}</span><button disabled={page>=pages} onClick={()=>setPage(page+1)}>Suivant</button></div></>
  </section>;
}

