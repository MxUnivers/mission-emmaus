import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '../../../components/Modal';
import LanguageTabs from '../../../components/LanguageTabs';
import AdminThumbnail from '../../../components/AdminThumbnail';
import PastorEditor from '../../../components/PastorEditor';
import OptionalImageField, { useImageDrafts } from '../../../components/OptionalImageField';
import { actionTarget } from '../../../components/PageActions';
import { apiFetch } from '../../../lib/api';
import { uploadFile } from '../../../lib/imagekit';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';
import { useConfirm } from '../../../components/ConfirmationProvider';

const langs=['fr','en','de','zh','es','it','pt'];
const pageNames={home:'Accueil',about:'À propos',communities:'Communautés',programs:'Programmes',
  events:'Événements',gallery:'Galeries',videos:'Vidéos',contact:'Contact',footer:'Pied de page',legal:'Pages légales'};
const sections={
  home:[['hero','Bannière'],['pastor','Message pastoral'],['cta','Invitation']],
  about:[['hero','Bannière'],['history','Histoire'],['vision','Vision'],['mission','Mission'],['pastor','Pasteur'],
    ['goals','Objectifs'],['face-to-face','Face-à-face']],
  communities:[['hero','Bannière'],['intro','Introduction'],['cta','Invitation']],
  programs:[['hero','Bannière'],['cta','Invitation']],events:[['hero','Bannière']],
  gallery:[['hero','Bannière'],['intro','Introduction']],videos:[['hero','Bannière'],['subscribe','Abonnement']],
  contact:[['hero','Bannière'],['info','Informations'],['map','Carte']],footer:[['about','Présentation']],
  legal:[['hero','Bannière'],['privacy','Confidentialité'],['terms','Conditions']]
};
const values=[['love','Amour'],['word','Parole'],['community','Communauté'],['service','Service'],['mission','Mission'],['excellence','Excellence']];
const fields=[['title','Titre'],['subtitle','Sous-titre'],['content','Contenu'],['content2','Contenu complémentaire'],['content3','Troisième texte']];
const localized=value=>typeof value==='string'?{fr:value}:value || {};
const translate=(value,lang,text)=>({...localized(value),[lang]:text});
const slug=value=>String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
const excerpt=value=>localized(value).fr || '';

async function readBlocks(){
  const rows=[];
  for(let page=1,pages=1;page<=pages;page++){
    const result=await apiFetch('/api/pages?limit=100&page='+page,{lang:'raw'});
    rows.push(...result.data);pages=result.pagination.pages;
  }
  return rows;
}

function cardsFor(page,rows){
  const cards=(Object.hasOwn(sections,page)?sections[page]:[]).map(([section,label])=>({key:page+'.'+section,section,label}));
  if(page==='about')for(const [key,label] of values)cards.push({key:'about.values.'+key,section:'values',label:'Valeur · '+label});
  const known=new Set(cards.map(c=>c.key));
  for(const row of rows.filter(r=>r.page===page))if(!known.has(row.key)){
    const label=row.key.startsWith('about.values.')?'Valeur · '+(excerpt(row.title) || row.section):excerpt(row.title) || row.section || row.key;
    cards.push({key:row.key,section:row.section,label});known.add(row.key);
  }
  const byKey=new Map(rows.filter(r=>r.page===page).map(r=>[r.key,r]));
  return cards.map(card=>({...card,row:byKey.get(card.key)}));
}

export default function AdminPages(){
 const {refreshContent,reloadSettings}=useTranslation();
 const confirm=useConfirm();
 const images=useImageDrafts();
 const [rows,setRows]=useState([]),[settings,setSettings]=useState(null),[page,setPage]=useState('home');
 const [form,setForm]=useState(null),[pastorOpen,setPastorOpen]=useState(false),[lang,setLang]=useState('fr');
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[conflict,setConflict]=useState(false);
 const request=useRef(0),settingsRequest=useRef(0);
 const load=useCallback(async()=>{
   const id=++request.current;
   try{const data=await readBlocks();if(id===request.current)setRows(data);}
   catch(e){if(id===request.current)setError(e.message);}
   finally{if(id===request.current)setLoading(false);}
 },[]);
 const loadSettings=useCallback(async()=>{
   const id=++settingsRequest.current;
   try{const data=await apiFetch('/api/settings',{lang:'raw'});if(id===settingsRequest.current)setSettings(data);}
   catch(e){if(id===settingsRequest.current)setError(e.message);}
 },[]);
 useEffect(()=>{load();loadSettings();return()=>{request.current++;settingsRequest.current++;};},[load,loadSettings]);
 useAdminResourceUpdates(['pages','settings'],()=>Promise.all([load(),loadSettings()]));
 const pages=[...Object.keys(pageNames),...new Set(rows.map(r=>r.page).filter(p=>p && !Object.hasOwn(pageNames,p)))];
 const titleOf=p=>Object.hasOwn(pageNames,p)?pageNames[p]:p;
 const cards=cardsFor(page,rows);
 function selectPage(p){setPage(p);setMessage('');setError('');}
 function tabKey(e,index){
   const next=e.key==='ArrowRight'?(index+1)%pages.length:e.key==='ArrowLeft'?(index+pages.length-1)%pages.length:
     e.key==='Home'?0:e.key==='End'?pages.length-1:null;
   if(next===null)return;e.preventDefault();selectPage(pages[next]);document.getElementById('content-tab-'+next)?.focus();
 }
 function edit(card){
   images.clear();setLang('fr');setError('');setMessage('');setConflict(false);
   setForm(card.row?{...card.row,displayLabel:card.label}:{key:card.key,page,section:card.section,
     isPublished:card.section!=='face-to-face',displayLabel:card.label,
     ...(card.section==='face-to-face'?{title:{fr:'Face-à-face'}}:{})});
 }
 function add(kind='block'){
   images.clear();setLang('fr');setError('');setMessage('');setConflict(false);
   setForm({key:'',page,section:kind==='value'?'values':'',isPublished:true,displayLabel:kind==='value'?'Nouvelle valeur':'Nouveau bloc',newKind:kind});
 }
 function change(k,v){setForm(f=>({...f,[k]:v}));}
 async function uploadAttachment(file){
   if(!file)return;setBusy(true);setError('');
   try{
     const url=await uploadFile(file);
     setForm(f=>({...f,attachments:[...(f.attachments || []),{url,label:{fr:file.name}}]}));
   }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function save(e){
   e.preventDefault();setBusy(true);setError('');
   try{
     const { _id,__v,createdAt,updatedAt,displayLabel,newKind,...body }=form;
     if(!body.key){
       const name=slug(excerpt(body.title));
       if(!name)throw Error('Renseignez un titre français pour créer ce bloc.');
       body.key=page+(newKind==='value'?'.values.':'.')+name;
       if(rows.some(r=>r.key===body.key))throw Error('Un bloc porte déjà ce nom. Choisissez un autre titre.');
       if(!body.section)body.section=name;
     }
     for(const key of ['ctaLink','ctaLink2'])if(body[key] && !actionTarget(body[key]))
       throw Error('Un lien de bouton doit commencer par /, https:// ou http://.');
     const uploaded=await images.resolve();
     if(uploaded.image)body.image=uploaded.image;
     if(body.items)body.items=body.items.map((item,index)=>uploaded['item:'+index]?{...item,image:uploaded['item:'+index]}:item);
     await apiFetch('/api/pages'+(_id?'/'+encodeURIComponent(body.key):''),{method:_id?'PUT':'POST',
       body:{...body,...(_id && updatedAt?{expectedUpdatedAt:updatedAt}:{})},lang:'raw'});
     images.clear();setForm(null);setMessage('Contenu enregistré.');refreshContent();await load();
   }catch(e){setError(e.message);setConflict(e.status===409);}finally{setBusy(false);}
 }
 async function reloadBlock(){
   if(!await confirm({message:'Abandonner les modifications de ce bloc et recharger sa version actuelle ?'}))return;
   setBusy(true);
   try{const row=await apiFetch('/api/pages/'+encodeURIComponent(form.key),{lang:'raw'});
     images.clear();setForm({...row,displayLabel:form.displayLabel});setError('');setConflict(false);
   }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 function savedPastor(result){
   settingsRequest.current++;setSettings(result.settings);reloadSettings();
   setMessage(result.mentions?.skipped?'Profil enregistré. Certaines mentions ont changé entre-temps. Vérifiez les textes pastoraux.':'Profil du pasteur enregistré.');
   if(result.mentions?.updated)load();
 }
 return <section className="mx-auto max-w-6xl space-y-5 p-3 md:p-5">
   <header><h1 className="text-2xl font-bold text-slate-900">Contenus des pages</h1>
     <p className="mt-1 text-sm text-slate-600">Choisissez une page pour voir ses sections, puis ouvrez une fiche pour la modifier.</p></header>
   {message && <p role="status" className="rounded bg-green-50 p-3 text-green-900">{message}</p>}
   {error && !form && <p role="alert" className="rounded bg-red-50 p-3 text-red-800">{error}</p>}
   <div role="tablist" aria-label="Pages du site" className="flex gap-2 overflow-x-auto border-b pb-3">
     {pages.map((p,i)=><button key={p} id={'content-tab-'+i} role="tab" aria-selected={page===p}
       aria-controls={'content-panel-'+i} tabIndex={page===p?0:-1} onKeyDown={e=>tabKey(e,i)} onClick={()=>selectPage(p)}
       className={'shrink-0 rounded-lg border px-3 py-2 text-sm font-medium '+(page===p?'border-amber-600 bg-amber-100 text-amber-950':'bg-white text-slate-700')}>
       {titleOf(p)}</button>)}
   </div>
   <div role="tabpanel" id={'content-panel-'+pages.indexOf(page)} aria-labelledby={'content-tab-'+pages.indexOf(page)} className="space-y-4">
     <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-slate-500">Page sélectionnée</p>
       <h2 className="text-xl font-bold">{titleOf(page)}</h2></div>
       <div className="flex flex-wrap gap-2"><button className="rounded-lg bg-amber-500 px-4 py-2 font-medium" onClick={()=>add()}>Ajouter un bloc</button>
         {page==='about' && <button className="rounded-lg border px-4 py-2" onClick={()=>add('value')}>Ajouter une valeur</button>}</div>
     </div>
     {['home','about'].includes(page) && <article className="flex flex-wrap items-center gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
       <AdminThumbnail src={settings?.pastor?.photo} className="h-16 w-16"/>
       <div className="min-w-0 flex-1"><h3 className="font-semibold">Identité du pasteur</h3>
         <p className="break-words text-sm text-slate-700">{settings?.pastor?.name || 'Nom non renseigné'}</p>
         <p className="text-xs text-slate-600">Partagée par l’accueil et À propos</p></div>
       <button disabled={!settings} onClick={()=>{setError('');setPastorOpen(true);}} className="rounded border bg-white px-3 py-2 disabled:opacity-50">Modifier l’identité du pasteur</button>
     </article>}
     {loading ? <p>Chargement des contenus…</p> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
       {cards.map(card=><article key={card.key} className="flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm">
         {card.row?.image && <AdminThumbnail src={card.row.image} className="h-32 w-full rounded-none"/>}
         <div className="flex flex-1 flex-col gap-2 p-4"><div className="flex flex-wrap items-start justify-between gap-2">
           <h3 className="font-semibold text-slate-900">{card.label}</h3>
           <span className={'rounded-full px-2 py-1 text-xs '+(card.row?.isPublished?'bg-green-100 text-green-800':'bg-slate-100 text-slate-600')}>
             {!card.row?'À renseigner':card.row.isPublished?'Publié':'Brouillon'}</span></div>
           {excerpt(card.row?.title) && <p className="font-medium text-slate-800">{excerpt(card.row.title)}</p>}
           {excerpt(card.row?.content) && <p className="line-clamp-3 whitespace-pre-wrap text-sm text-slate-600">{excerpt(card.row.content)}</p>}
           {(excerpt(card.row?.ctaLabel) || excerpt(card.row?.ctaLabel2)) && <p className="text-xs text-slate-600">
             Boutons · {[excerpt(card.row?.ctaLabel),excerpt(card.row?.ctaLabel2)].filter(Boolean).join(' / ')}</p>}
           <button aria-label={'Modifier '+card.label} className="mt-auto self-start rounded border px-3 py-2" onClick={()=>edit(card)}>
             {card.row?'Modifier':'Renseigner'}</button>
         </div></article>)}
     </div>}
   </div>
   {form && <Modal title="Contenu de page" onClose={()=>{if(!busy){images.clear();setForm(null);setError('');}}}>
     <form onSubmit={save} className="space-y-4">
       <p className="rounded bg-slate-100 p-2 text-sm font-medium">{titleOf(form.page)} · {form.displayLabel}</p>
       <fieldset className="space-y-3 rounded border p-3"><legend className="px-2 font-semibold">Textes</legend>
         <LanguageTabs codes={langs} value={lang} onChange={setLang}/>
         {fields.map(([key,label])=><label key={key} className="block">{label} ({lang})
           <textarea aria-label={label+' ('+lang+')'} required={!form.key && key==='title' && lang==='fr'} className="mt-1 w-full rounded border p-2"
             value={localized(form[key])[lang] || ''} onChange={e=>change(key,translate(form[key],lang,e.target.value))}/></label>)}
       </fieldset>
       <div className="space-y-2"><OptionalImageField value={form.image || ''} onChange={v=>change('image',v)}
         file={images.files.image} onFile={f=>images.select('image',f)} disabled={busy}/>
         <label className="block">Texte alternatif<input className="mt-1 w-full rounded border p-2" value={form.imageAlt || ''} onChange={e=>change('imageAlt',e.target.value)}/></label>
       </div>
       <fieldset className="space-y-3 rounded border p-3"><legend className="px-2 font-semibold">Boutons et liens</legend>
         <p className="text-sm text-slate-600">Renseignez le libellé et la destination de chaque bouton souhaité.</p>
         {[[1,'ctaLabel','ctaLink'],[2,'ctaLabel2','ctaLink2']].map(([n,labelKey,linkKey])=><div key={n} className="space-y-2 rounded border p-3">
           <h3 className="font-medium">Bouton {n}</h3>
           <label className="block">{n===1?'Libellé du premier bouton':'Libellé du second bouton'} ({lang})
             <input className="mt-1 w-full rounded border p-2" value={localized(form[labelKey])[lang] || ''}
               onChange={e=>change(labelKey,translate(form[labelKey],lang,e.target.value))}/></label>
           <label className="block">{n===1?'Lien du premier bouton':'Lien du second bouton'}
             <input list="page-link-options" className="mt-1 w-full rounded border p-2" value={form[linkKey] || ''}
               onChange={e=>change(linkKey,e.target.value)}/></label>
           {localized(form[labelKey])[lang] && <div className="flex items-center gap-2 text-xs text-slate-600">
             <span className="rounded-full bg-amber-500 px-4 py-2 text-white">{localized(form[labelKey])[lang]}</span>
             {!actionTarget(form[linkKey]) && <span>Destination à compléter</span>}</div>}
         </div>)}
         <datalist id="page-link-options">{['/contact','/about','/events','/programs','/communities','/gallery','/videos'].map(url=><option key={url} value={url}/>)}</datalist>
         <label className="mt-2 block"><input type="checkbox" checked={!!form.customActions} onChange={e=>change('customActions',e.target.checked)}/> Utiliser uniquement les actions renseignées</label>
       </fieldset>
       <details className="rounded border p-3"><summary className="cursor-pointer font-semibold">Éléments de liste et fichiers</summary>
         <div className="mt-3 space-y-3">
           {(form.items || []).map((item,i)=><div key={i} className="space-y-2 rounded border p-2">
             {[['title','Titre de l’élément'],['text','Texte de l’élément']].map(([key,label])=><label key={key} className="block">{label}
               <textarea aria-label={label} className="w-full border p-2" value={localized(item[key])[lang] || ''} onChange={e=>change('items',(form.items || []).map((v,n)=>n===i?{...v,[key]:translate(v[key],lang,e.target.value)}:v))}/></label>)}
             <OptionalImageField label="Image de l’élément" value={item.image || ''} file={images.files['item:'+i]}
               onFile={f=>images.select('item:'+i,f)} disabled={busy}
               onChange={v=>change('items',form.items.map((item,n)=>n===i?{...item,image:v}:item))}/>
             <button type="button" onClick={()=>{images.removeItem(i);change('items',form.items.filter((_,n)=>n!==i));}}>Retirer</button>
           </div>)}
           <button type="button" onClick={()=>change('items',[...(form.items || []),{}])}>Ajouter un élément</button>
           <label className="block">Ajouter un fichier<input type="file" disabled={busy} onChange={e=>uploadAttachment(e.target.files[0])}/></label>
           {(form.attachments || []).map((a,i)=><div key={i} className="space-y-2 rounded border p-2">
             <label className="block">Libellé du fichier<input className="w-full border p-2" value={localized(a.label)[lang] || ''}
               onChange={e=>change('attachments',form.attachments.map((v,n)=>n===i?{...v,label:translate(v.label,lang,e.target.value)}:v))}/></label>
             <label className="block">URL du fichier<input type="url" className="w-full border p-2" value={a.url || ''}
               onChange={e=>change('attachments',form.attachments.map((v,n)=>n===i?{...v,url:e.target.value}:v))}/></label>
             <button type="button" onClick={()=>change('attachments',form.attachments.filter((_,n)=>n!==i))}>Retirer</button>
           </div>)}
         </div>
       </details>
       <label className="block">Ordre<input type="number" className="mt-1 w-full rounded border p-2" value={form.order || 0} onChange={e=>change('order',Number(e.target.value))}/></label>
       <label className="block"><input type="checkbox" checked={form.isPublished!==false} onChange={e=>change('isPublished',e.target.checked)}/> Publié</label>
       {error && <p role="alert" className="text-red-700">{error}</p>}
       {conflict && <button type="button" disabled={busy} onClick={reloadBlock} className="rounded border px-3 py-2">Recharger ce bloc</button>}
       <div className="flex gap-3"><button disabled={busy} className="rounded bg-amber-500 px-4 py-2">Enregistrer</button>
         <button type="button" disabled={busy} onClick={()=>{images.clear();setForm(null);setError('');}}>Annuler</button></div>
     </form>
   </Modal>}
   {pastorOpen && settings && <PastorEditor settings={settings} onClose={()=>setPastorOpen(false)} onSaved={savedPastor}/>}
 </section>;
}
