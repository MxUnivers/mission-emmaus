import { useEffect, useState } from 'react';
import { apiFetch } from '../../../lib/api';
import { uploadImage } from '../../../lib/imagekit';
import { useTranslation } from '../../../hooks/useTranslation';
const langs=['fr','en','de','zh','es','it','pt'];
export default function AdminSettings(){
 const {reloadSettings}=useTranslation();
 const [form,setForm]=useState(null),[lang,setLang]=useState('fr'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{apiFetch('/api/settings',{lang:'raw'}).then(setForm).catch(e=>setMessage(e.message));},[]);
 function set(path,value){setForm(f=>{const n=structuredClone(f);const parts=path.split('.');let o=n;for(const p of parts.slice(0,-1))o=o[p] ||= {};o[parts.at(-1)]=value;return n;});}
 function value(path){return path.split('.').reduce((o,k)=>o?.[k],form);}
 async function upload(k,file){if(!file)return;setBusy(true);try{set(k,await uploadImage(file));}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 async function save(e){e.preventDefault();setBusy(true);try{const {_id,__v,createdAt,updatedAt,...body}=form;await apiFetch('/api/settings',{method:'PUT',body});reloadSettings();setMessage('Paramètres enregistrés.');}catch(e){setMessage(e.message);}finally{setBusy(false);}}
 return <section className="space-y-4 max-w-3xl"><h1 className="text-2xl font-bold">Paramètres du site</h1>{message && <p role="status">{message}</p>}
 {form && <form onSubmit={save} className="space-y-3 bg-white p-4 rounded">
 {['siteName','logo','newsletterImage','logoAlt','email','copyright','social.facebook','social.instagram','social.youtube','social.twitter','social.x','social.tiktok','serviceTimes.sunday','serviceTimes.wednesday','pastor.name','pastor.photo',...['primary','secondary','footer','footerText','text','backgroundWarm'].map(k=>'colors.'+k)].map(k=><label key={k} className="block">{k}<input name={k} className="border p-2 w-full" value={value(k) || ''} onChange={e=>set(k,e.target.value)}/>
 {['logo','newsletterImage','pastor.photo'].includes(k) && <input type="file" accept="image/*" disabled={busy} onChange={e=>upload(k,e.target.files[0])}/>}</label>)}
 {Object.entries({phones:'Téléphones',whatsappNumbers:'Numéros WhatsApp',addresses:'Adresses'}).map(([k,label])=><label key={k} className="block">{label} (une valeur par ligne)<textarea name={k} className="border p-2 w-full" value={(form[k] || []).join('\n')} onChange={e=>set(k,e.target.value.split('\n'))}/></label>)}
 <div className="flex gap-1 flex-wrap">{langs.map(l=><button key={l} type="button" className={'border px-3 '+(l===lang?'bg-amber-200':'')} onClick={()=>setLang(l)}>{l.toUpperCase()}</button>)}</div>
 {['tagline','footerText','slogan','vision','mission','pastor.title','pastor.message'].map(k=><label key={k} className="block">{k} ({lang})<textarea className="border p-2 w-full" value={value(k)?.[lang] || ''} onChange={e=>set(k,{...value(k),[lang]:e.target.value})}/></label>)}
 <button disabled={busy} className="bg-amber-500 px-4 py-2">Enregistrer</button></form>}</section>;
}
