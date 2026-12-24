import BlockDetails from '../../components/BlockDetails';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useTranslation } from '../../hooks/useTranslation';
import PageActions from '../../components/PageActions';

export default function Legal(){
 const {slug}=useParams(),{lang,blocks}=useTranslation();
 const [doc,setDoc]=useState(null),[error,setError]=useState('');
 const hero=blocks['legal.hero'];
 useEffect(()=>{
   let live=true;setDoc(null);setError('');
   if(!['privacy','terms'].includes(slug)){setError('Page introuvable.');return;}
   apiFetch('/api/pages/legal.'+slug,{lang,anonymous:true}).then(d=>live&&setDoc(d))
     .catch(()=>live&&setError('Ce contenu n’est pas encore renseigné.'));
   return()=>{live=false;};
 },[slug,lang]);
 return <article className="pt-20">
   <header className={'relative overflow-hidden '+(hero?.image?'text-white':'bg-[#FAF8F5]')}>
     {hero?.image && <><img src={hero.image} alt={hero.imageAlt || ''} className="absolute inset-0 w-full h-full object-cover"/><div className="absolute inset-0 bg-black/50"/></>}
     <div className="relative max-w-3xl mx-auto px-6 py-10">
       <h1 className="text-2xl font-bold">{doc?.title || (slug==='privacy'?'Confidentialité':'Conditions')}</h1>
       {hero?.title && <h2 className="text-xl">{hero.title}</h2>}{hero?.subtitle && <p>{hero.subtitle}</p>}
       <PageActions block={hero} dark={!!hero?.image}/>
     </div>
   </header>
   <div className="max-w-3xl mx-auto px-6"><BlockDetails block={hero} omit={['title','subtitle','image']}/></div>
   <section className="max-w-3xl mx-auto px-6 py-8 space-y-4">
     {error && <p role="status">{error}</p>}{doc?.subtitle && <p>{doc.subtitle}</p>}
     {doc?.image && <img src={doc.image} alt={doc.imageAlt || ''} className="max-h-80 object-contain"/>}
     {[doc?.content,doc?.content2,doc?.content3].filter(Boolean).map((v,i)=><p key={i} className="whitespace-pre-wrap">{v}</p>)}
     {(doc?.items || []).map((item,i)=><div key={i}>{item.image && <img src={item.image} alt="" className="max-h-48 object-contain"/>}<strong>{item.title}</strong><p>{item.text}</p></div>)}
     {(doc?.attachments || []).filter(a=>/^https?:\/\//i.test(a.url)).map((a,i)=><a key={i} className="block underline" href={a.url} target="_blank" rel="noopener noreferrer">{a.label || a.url}</a>)}
     <PageActions block={doc}/>
   </section>
 </article>;
}
