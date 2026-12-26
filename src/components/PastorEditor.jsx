import { useState } from 'react';
import Modal from './Modal';
import LanguageTabs from './LanguageTabs';
import { useConfirm } from './ConfirmationProvider';
import { apiFetch } from '../lib/api';
import { uploadImage } from '../lib/imagekit';

const languages=['fr','en','de','zh','es','it','pt'];
const profileFrom=settings=>({name:settings?.pastor?.name || '',title:{...(settings?.pastor?.title || {})},
  message:{...(settings?.pastor?.message || {})},photo:settings?.pastor?.photo || ''});

export default function PastorEditor({settings,onClose,onSaved}){
 const confirm=useConfirm();
 const [base,setBase]=useState(settings),[profile,setProfile]=useState(()=>profileFrom(settings));
 const [lang,setLang]=useState('fr'),[mentions,setMentions]=useState(true),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[conflict,setConflict]=useState(false);
 async function upload(file){
   if(!file)return;
   setBusy(true);setError('');
   try{const photo=await uploadImage(file);setProfile(p=>({...p,photo}));}catch(e){setError(e.message);}finally{setBusy(false);}
 }
 async function save(e){
   e.preventDefault();setBusy(true);setError('');
   try{
     const result=await apiFetch('/api/settings/pastor',{method:'PATCH',lang:'raw',body:{...profile,
       replaceMentions:mentions,...(base?.updatedAt?{expectedUpdatedAt:base.updatedAt}:{})}});
     onSaved({...result,previousUpdatedAt:base?.updatedAt});onClose();
   }catch(e){setError(e.message);setConflict(e.status===409);}finally{setBusy(false);}
 }
 async function reload(){
   if(!await confirm({message:'Abandonner les modifications du profil et recharger les paramètres ?'}))return;
   setBusy(true);
   try{
     const current=await apiFetch('/api/settings',{lang:'raw'});
     setBase(current);setProfile(profileFrom(current));setError('');setConflict(false);
   }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <Modal title="Identité du pasteur" onClose={()=>!busy && onClose()}>
   <form onSubmit={save} className="space-y-4">
     <p className="text-sm text-slate-600">Ce nom est affiché sur l’accueil et la page À propos.</p>
     <label className="block font-medium">Nom affiché du pasteur
       <input required maxLength={160} className="mt-1 w-full rounded border p-2" value={profile.name}
         onChange={e=>setProfile(p=>({...p,name:e.target.value}))}/></label>
     <fieldset className="space-y-2 rounded border p-3"><legend className="px-2 font-medium">Fonction ou titre</legend>
       <LanguageTabs codes={languages} value={lang} onChange={setLang}/>
       <label className="block">Titre ({lang})<input maxLength={200} className="mt-1 w-full rounded border p-2"
         value={profile.title[lang] || ''} onChange={e=>setProfile(p=>({...p,title:{...p.title,[lang]:e.target.value}}))}/></label>
       <label className="block">Message pastoral de secours ({lang})<textarea maxLength={5000} className="mt-1 w-full rounded border p-2"
         value={profile.message[lang] || ''} onChange={e=>setProfile(p=>({...p,message:{...p.message,[lang]:e.target.value}}))}/></label>
     </fieldset>
     <label className="block font-medium">Photo du pasteur (URL)<input type="url" className="mt-1 w-full rounded border p-2"
       value={profile.photo} onChange={e=>setProfile(p=>({...p,photo:e.target.value}))}/></label>
     <label className="block text-sm">Téléverser une photo via ImageKit<input type="file" accept="image/*" disabled={busy}
       className="mt-1 block" onChange={e=>upload(e.target.files[0])}/></label>
     <p className="text-xs text-slate-600">Une image définie dans la section pastorale d’une page reste prioritaire.</p>
     {/^https?:\/\//i.test(profile.photo) && <img src={profile.photo} alt="Aperçu du pasteur" className="h-24 w-24 rounded object-cover"/>}
     <label className="flex items-start gap-2 rounded bg-amber-50 p-3 text-sm">
       <input type="checkbox" className="mt-1" checked={mentions} onChange={e=>setMentions(e.target.checked)}/>
       <span>Remplacer aussi les mentions de l’ancien nom dans les textes pastoraux de l’accueil et d’À propos.</span>
     </label>
     {error && <p role="alert" className="text-red-700">{error}</p>}
     {conflict && <button type="button" className="rounded border px-3 py-2" onClick={reload}>Recharger le profil</button>}
     <div className="flex gap-3"><button disabled={busy} className="rounded bg-amber-500 px-4 py-2">Enregistrer</button>
       <button type="button" disabled={busy} onClick={onClose}>Annuler</button></div>
   </form>
 </Modal>;
}
