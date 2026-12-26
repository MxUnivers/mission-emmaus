import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { useTranslation } from '../../../hooks/useTranslation';
import LanguageTabs from '../../../components/LanguageTabs';
import { mediaLabels, mediaOrderFrom } from '../../../lib/mediaOrder';
import { useContentRevision } from '../../../hooks/useTranslation';
import { useConfirm } from '../../../components/ConfirmationProvider';
import PastorEditor from '../../../components/PastorEditor';
import OptionalImageField, { useImageDrafts } from '../../../components/OptionalImageField';
const langs=['fr','en','de','zh','es','it','pt'];
const groups=[['identity','Identité'],['contact','Coordonnées'],['social','Réseaux sociaux'],['footer','Pied de page'],['texts','Textes'],['media','Ordre des médias']];
const colorLabels={primary:'Couleur principale',primaryLight:'Principale claire',primaryDark:'Principale foncée',
 secondary:'Couleur secondaire',secondaryLight:'Secondaire claire',accent:'Accent',text:'Texte',
 textLight:'Texte secondaire',background:'Fond',backgroundWarm:'Fond chaleureux',footer:'Fond du pied de page',footerText:'Texte du pied de page'};
const socialLabels={facebook:'Facebook',instagram:'Instagram',youtube:'YouTube',twitter:'Twitter',x:'X',tiktok:'TikTok'};
const textLabels={tagline:'Signature du site',footerText:'Présentation du pied de page',slogan:'Slogan du pied de page',vision:'Vision',mission:'Mission'};
export default function AdminSettings(){
 const {reloadSettings}=useTranslation();
 const revision=useContentRevision('settings'),confirmAction=useConfirm();
 const images=useImageDrafts();
 const [form,setForm]=useState(null),[lang,setLang]=useState('fr'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [remoteChanged,setRemoteChanged]=useState(false);
 const [pastorOpen,setPastorOpen]=useState(false);
 const dirty=useRef(false),savedAt=useRef(null);
 function accept(data){savedAt.current=data.updatedAt || null;dirty.current=false;images.clear();setForm(data);setRemoteChanged(false);}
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
 async function save(e){e.preventDefault();setBusy(true);try{
   if(remoteChanged)throw Error('Rechargez les paramètres avant de les enregistrer.');
   const {_id,__v,createdAt,updatedAt,...body}=form;
   const result=await apiFetch('/api/settings',{method:'PUT',lang:'raw',body:{...body,...await images.resolve(),...(updatedAt?{expectedUpdatedAt:updatedAt}:{})}});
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
 function textField(key,label,type='text'){
   return <label key={key} className="block text-sm font-medium">{label}
     <input name={key} type={type} className="mt-1 w-full rounded border p-2" value={value(key) || ''}
       onChange={e=>set(key,e.target.value)}/></label>;
 }
 function imageField(key,label){
   return <OptionalImageField key={key} name={key} label={label} value={value(key) || ''} file={images.files[key]} disabled={busy}
     onChange={v=>set(key,v)} onFile={file=>{images.select(key,file);if(file)dirty.current=true;}}/>;
 }
 return <section className="mx-auto max-w-4xl space-y-4"><h1 className="text-2xl font-bold">Paramètres du site</h1>{message && <p role="status">{message}</p>}
 {form && <form onSubmit={save} className="space-y-4">
 {remoteChanged && <div role="alert" className="rounded border border-amber-300 bg-amber-50 p-3">
   Les paramètres ont été modifiés ailleurs. Rechargez-les avant d’enregistrer.
   <button type="button" disabled={busy} onClick={reload} className="ml-2 rounded border px-3 py-1">Recharger les paramètres</button>
 </div>}
 <nav aria-label="Rubriques des paramètres" className="flex flex-wrap gap-2">
   {groups.map(([id,label])=><a key={id} href={'#site-settings-'+id} className="rounded border bg-white px-3 py-2 text-sm">{label}</a>)}
 </nav>
 <fieldset id="site-settings-identity" className="space-y-3 rounded-lg border bg-white p-4"><legend className="px-2 font-semibold">Identité du site</legend>
 {textField('siteName','Nom du site')}{imageField('logo','Logo du site')}{textField('logoAlt','Texte alternatif du logo')}
 {imageField('newsletterImage','Image de la newsletter')}
 <div className="space-y-2 rounded-lg border p-3"><h2 className="font-semibold">Profil du pasteur</h2>
 <p>{form.pastor?.name || 'Nom non renseigné'}</p>
 <button type="button" className="rounded border px-3 py-2" onClick={()=>setPastorOpen(true)}>Modifier l’identité du pasteur</button></div>
 </fieldset>
 <fieldset id="site-settings-contact" className="space-y-3 rounded-lg border bg-white p-4"><legend className="px-2 font-semibold">Coordonnées et horaires</legend>
 {textField('email','Adresse e-mail interne','email')}
 {Object.entries({phones:'Téléphones',whatsappNumbers:'Numéros WhatsApp',addresses:'Adresses'}).map(([k,label])=><label key={k} className="block text-sm font-medium">{label} (une valeur par ligne)<textarea name={k} className="mt-1 w-full rounded border p-2" value={(form[k] || []).join('\n')} onChange={e=>set(k,e.target.value.split('\n'))}/></label>)}
 {textField('serviceTimes.sunday','Horaire du dimanche')}{textField('serviceTimes.wednesday','Horaire du mercredi')}
 </fieldset>
 <fieldset id="site-settings-social" className="space-y-3 rounded-lg border bg-white p-4"><legend className="px-2 font-semibold">Réseaux sociaux</legend>
 {Object.entries(socialLabels).map(([key,label])=>textField('social.'+key,label,'url'))}
 </fieldset>
 <fieldset id="site-settings-footer" className="space-y-3 rounded-lg border bg-white p-4"><legend className="px-2 font-semibold">Pied de page</legend>
 {textField('copyright','Mention de droits')}
 {Object.entries(colorLabels).map(([key,label])=><label key={key} className="flex items-center gap-3 text-sm">{label}
   <input type="color" aria-label={label} value={/^#[0-9a-f]{6}$/i.test(form.colors?.[key] || '')?form.colors[key]:'#ffffff'}
     onChange={e=>set('colors.'+key,e.target.value)} className="ml-auto h-8 w-12 cursor-pointer"/>
   <span className="w-20 font-mono">{form.colors?.[key]}</span></label>)}
 <div className="rounded p-4" style={{backgroundColor:form.colors?.footer,color:form.colors?.footerText}}>Aperçu des couleurs du pied de page</div>
 </fieldset>
 <fieldset id="site-settings-texts" className="space-y-3 rounded-lg border bg-white p-4"><legend className="px-2 font-semibold">Textes du site</legend>
 <LanguageTabs codes={langs} value={lang} onChange={setLang}/>
 {Object.entries(textLabels).map(([k,label])=><label key={k} className="block text-sm font-medium">{label} ({lang})<textarea className="mt-1 w-full rounded border p-2" value={value(k)?.[lang] || ''} onChange={e=>set(k,{...value(k),[lang]:e.target.value})}/></label>)}
 </fieldset>
 <fieldset id="site-settings-media" className="space-y-2 rounded-lg border bg-white p-4"><legend className="px-2 font-semibold">Ordre des médias sur l’accueil</legend>
 <p className="text-sm text-slate-600">Déplacez les sections pour choisir leur ordre. Une section sans contenu publié reste masquée.</p>
 {mediaOrderFrom(form.homeMediaOrder).map((key,index)=><div key={key} className="flex items-center gap-2">
 <span className="flex-1">{index+1}. {mediaLabels[key]}</span>
 <button type="button" disabled={index===0} onClick={()=>moveMedia(index,-1)} aria-label={'Monter '+mediaLabels[key]} className="rounded border px-3 py-1 disabled:opacity-40">↑</button>
 <button type="button" disabled={index===2} onClick={()=>moveMedia(index,1)} aria-label={'Descendre '+mediaLabels[key]} className="rounded border px-3 py-1 disabled:opacity-40">↓</button>
 </div>)}</fieldset>
 <button disabled={busy || remoteChanged} className="rounded bg-amber-500 px-4 py-2 disabled:opacity-50">Enregistrer</button></form>}
 {pastorOpen && form && <PastorEditor settings={form} onClose={()=>setPastorOpen(false)} onSaved={pastorSaved}/>}
 </section>;
}
