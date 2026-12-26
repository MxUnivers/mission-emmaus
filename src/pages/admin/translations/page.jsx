import { useEffect, useState } from 'react';
import Modal from '../../../components/Modal';
import { useConfirm } from '../../../components/ConfirmationProvider';
import LanguageTabs from '../../../components/LanguageTabs';
import { apiFetch } from '../../../lib/api';
import { useAuth } from '../../../hooks/useAuth';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';

const langs=['fr','en','de','zh','es','it','pt'];
export default function AdminTranslations(){
 const confirmAction=useConfirm();
 const {role}=useAuth(),{refreshContent}=useTranslation();
 const [rows,setRows]=useState([]),[page,setPage]=useState(1),[pages,setPages]=useState(1);
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('');
 const [form,setForm]=useState(null),[lang,setLang]=useState('fr'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 async function load(){
   const q=new URLSearchParams({flat:'true',lang:'raw',page:String(page),limit:'25'});
   if(filter)q.set('search',filter);
   const r=await apiFetch('/api/translations?'+q);
   setRows(r.data);setPages(r.pagination.pages);
 }
 useAdminResourceUpdates('translations',()=>load().catch(e=>setMessage(e.message)));
 useEffect(()=>{let live=true;
   const q=new URLSearchParams({flat:'true',lang:'raw',page:String(page),limit:'25'});
   if(filter)q.set('search',filter);
   apiFetch('/api/translations?'+q).then(r=>{if(live){setRows(r.data);setPages(r.pagination.pages);}})
     .catch(e=>{if(live)setMessage(e.message);});
   return()=>{live=false;};
 },[page,filter]);
 function edit(row){setForm(row?{...row,values:{...row.values}}:{namespace:'',key:'',values:{},description:''});setLang('fr');setMessage('');}
 async function save(e){e.preventDefault();setBusy(true);try{
   const {namespace,key,values,description}=form;
   await apiFetch('/api/translations'+(form._id?'/'+form._id:''),{
     method:form._id?'PUT':'POST',body:{namespace,key,values,description}
   });
   setForm(null);setMessage('Traduction enregistrée.');refreshContent();await load();
 }catch(e){setMessage(e.message);}finally{setBusy(false);}}
 async function remove(){if(!await confirmAction({message:'Supprimer cette traduction ?',label:'Supprimer'}))return;setBusy(true);try{
   await apiFetch('/api/translations/'+form._id,{method:'DELETE'});
   setForm(null);setMessage('Traduction supprimée.');refreshContent();await load();
 }catch(e){setMessage(e.message);}finally{setBusy(false);}}
 return <section className="space-y-4 max-w-4xl">
   <h1 className="text-2xl font-bold">Traductions du site</h1>
   {message && !form && <p role="status">{message}</p>}
   <form className="flex gap-2" onSubmit={e=>{e.preventDefault();setPage(1);setFilter(search.trim());}}>
     <input className="border p-2 flex-1" placeholder="Rechercher une clé" value={search} onChange={e=>setSearch(e.target.value)}/>
     <button className="border px-3">Rechercher</button>
   </form>
   <button className="bg-amber-500 px-4 py-2" onClick={()=>edit(null)}>Ajouter une traduction</button>
   {rows.map(r=><button key={r._id} className="block w-full text-left bg-white border p-3" onClick={()=>edit(r)}>
     {r.namespace}.{r.key} · {r.values?.fr}
   </button>)}
   <div className="flex gap-3"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Précédent</button>{page}/{pages}<button disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Suivant</button></div>
   {form && <Modal title="Traduction" onClose={()=>setForm(null)}><form className="space-y-3" onSubmit={save}>
     {message && <p role="alert">{message}</p>}
     {['namespace','key','description'].map(k=><label key={k} className="block">{k}
       <input className="border p-2 w-full" required={k!=='description'} disabled={!!form._id && k!=='description'}
         value={form[k] || ''} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
     <LanguageTabs codes={langs} value={lang} onChange={setLang}/>
     <label className="block">Texte ({lang})<textarea className="border p-2 w-full" value={form.values?.[lang] || ''}
       onChange={e=>setForm({...form,values:{...form.values,[lang]:e.target.value}})}/></label>
     <div className="flex gap-3"><button disabled={busy} className="bg-amber-500 px-4 py-2">Enregistrer</button>
       {form._id && ['superadmin','admin'].includes(role) && <button type="button" disabled={busy} onClick={remove}>Supprimer</button>}
       <button type="button" onClick={()=>setForm(null)}>Annuler</button></div>
   </form></Modal>}
 </section>;
}
