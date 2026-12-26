import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { uploadImage } from '../../../lib/imagekit';
import { useTranslation } from '../../../hooks/useTranslation';
import LanguageTabs from '../../../components/LanguageTabs';
import { mediaLabels, mediaOrderFrom } from '../../../lib/mediaOrder';
import { useContentRevision } from '../../../hooks/useTranslation';
import { useConfirm } from '../../../components/ConfirmationProvider';
import PastorEditor from '../../../components/PastorEditor';
const langs=['fr','en','de','zh','es','it','pt'];
export default function AdminSettings(){
 const {reloadSettings}=useTranslation();
 const revision=useContentRevision('settings'),confirmAction=useConfirm();
 const [form,setForm]=useState(null),[lang,setLang]=useState('fr'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [remoteChanged,setRemoteChanged]=useState(false);
 const [pastorOpen,setPastorOpen]=useState(false);
 const dirty=useRef(false),savedAt=useRef(null);
 function accept(data){savedAt.current=data.updatedAt || null;dirty.current=false;setForm(data);setRemoteChanged(false);}
 useEffect(()=>{let live=true;
   apiFetch('/api/settings',{lang:'raw'}).then(data=>{
     if(!live)return;
     if(savedAt.current && data.updatedAt && Date.parse(data.updatedAt)<Date.parse(savedAt.current))return;
     if(dirty.current){if(data.updatedAt!==savedAt.current)setRemoteChanged(true);}
     else accept(data);
   }).catch(e=>live&&setMessage(e.message));return()=>{live=false;};
 },[revision]);
 function set(path,value){dirty.current=true;setForm(f=>{const n=structuredClone(f);const parts=path.split('.');let o=n;for(const p of parts.slice(0,-1))o=o[p] ||= {};o[parts.at(-1)]=value;return n;});}
 function value(path){return path.split('.').reduce((o,k)=>o?.[k],form);}
 function moveMedia(index,step){
   const order=mediaOrderFrom(form.homeMediaOrder);const next=index+step;
   if(next<0 || next>=order.length)return;
   [order[index],order[next]]=[order[next],order[index]];set('homeMediaOrder',order);
 }
 async function upload(k,file){if(!file)return;setBusy(true);try{set(k,await uploadImage(file));}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 async function save(e){e.preventDefault();setBusy(true);try{
   const {_id,__v,createdAt,updatedAt,...body}=form;
   const result=await apiFetch('/api/settings',{method:'PUT',lang:'raw',body:{...body,...(updatedAt?{expectedUpdatedAt:updatedAt}:{})}});
   accept(result);reloadSettings();setMessage('Paramètres enregistrés.');
 }catch(e){setMessage(e.message);if(e.status===409)setRemoteChanged(true);}finally{setBusy(false);}}
 async function reload(){
   if(dirty.current && !await confirmAction({message:'Abandonner les modifications non enregistrées et recharger les paramètres ?'}))return;
   setBusy(true);try{accept(await apiFetch('/api/settings',{lang:'raw'}));setMessage('Paramètres rechargés.');}
   catch(e){setMessage(e.message);}finally{setBusy(false);}
 }
 function pastorSaved(result){
   if(dirty.current){
     const changedElsewhere=(result.previousUpdatedAt || null)!==(savedAt.current || null);
     if(!changedElsewhere)savedAt.current=result.settings.updatedAt || null;
     setForm(f=>({...f,pastor:result.settings.pastor,...(!changedElsewhere?{updatedAt:result.settings.updatedAt}:{})}));
     setRemoteChanged(changedElsewhere);
   }else accept(result.settings);
   reloadSettings();
   setMessage(result.mentions?.skipped?'Profil enregistré. Vérifiez les textes pastoraux modifiés ailleurs.':'Profil du pasteur enregistré.');
 }
 return <section className="space-y-4 max-w-3xl"><h1 className="text-2xl font-bold">Paramètres du site</h1>{message && <p role="status">{message}</p>}
 {form && <form onSubmit={save} className="space-y-3 bg-white p-4 rounded">
 {remoteChanged && <div role="alert" className="rounded border border-amber-300 bg-amber-50 p-3">
   Les paramètres ont été modifiés ailleurs. Rechargez-les avant d’enregistrer.
   <button type="button" disabled={busy} onClick={reload} className="ml-2 rounded border px-3 py-1">Recharger les paramètres</button>
 </div>}
 <fieldset className="space-y-2 rounded-lg border p-3"><legend className="px-2 font-semibold">Ordre des médias sur l’accueil</legend>
 <p className="text-sm text-slate-600">Déplacez les sections pour choisir leur ordre. Une section sans contenu publié reste masquée.</p>
 {mediaOrderFrom(form.homeMediaOrder).map((key,index)=><div key={key} className="flex items-center gap-2">
 <span className="flex-1">{index+1}. {mediaLabels[key]}</span>
 <button type="button" disabled={index===0} onClick={()=>moveMedia(index,-1)} aria-label={'Monter '+mediaLabels[key]} className="rounded border px-3 py-1 disabled:opacity-40">↑</button>
 <button type="button" disabled={index===2} onClick={()=>moveMedia(index,1)} aria-label={'Descendre '+mediaLabels[key]} className="rounded border px-3 py-1 disabled:opacity-40">↓</button>
 </div>)}</fieldset>
 <fieldset className="space-y-2 rounded-lg border p-3"><legend className="px-2 font-semibold">Profil du pasteur</legend>
 <p>{form.pastor?.name || 'Nom non renseigné'}</p>
 <button type="button" className="rounded border px-3 py-2" onClick={()=>setPastorOpen(true)}>Modifier l’identité du pasteur</button></fieldset>
 {['siteName','logo','newsletterImage','logoAlt','email','copyright','social.facebook','social.instagram','social.youtube','social.twitter','social.x','social.tiktok','serviceTimes.sunday','serviceTimes.wednesday',...['primary','secondary','footer','footerText','text','backgroundWarm'].map(k=>'colors.'+k)].map(k=><label key={k} className="block">{k}<input name={k} className="border p-2 w-full" value={value(k) || ''} onChange={e=>set(k,e.target.value)}/>
 {['logo','newsletterImage'].includes(k) && <input type="file" accept="image/*" disabled={busy} onChange={e=>upload(k,e.target.files[0])}/>}</label>)}
 {Object.entries({phones:'Téléphones',whatsappNumbers:'Numéros WhatsApp',addresses:'Adresses'}).map(([k,label])=><label key={k} className="block">{label} (une valeur par ligne)<textarea name={k} className="border p-2 w-full" value={(form[k] || []).join('\n')} onChange={e=>set(k,e.target.value.split('\n'))}/></label>)}
 <LanguageTabs codes={langs} value={lang} onChange={setLang}/>
 {['tagline','footerText','slogan','vision','mission'].map(k=><label key={k} className="block">{k} ({lang})<textarea className="border p-2 w-full" value={value(k)?.[lang] || ''} onChange={e=>set(k,{...value(k),[lang]:e.target.value})}/></label>)}
 <button disabled={busy} className="bg-amber-500 px-4 py-2">Enregistrer</button></form>}
 {pastorOpen && form && <PastorEditor settings={form} onClose={()=>setPastorOpen(false)} onSaved={pastorSaved}/>}
 </section>;
}
