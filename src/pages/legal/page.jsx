import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch } from '../../lib/api';
import { useTranslation } from '../../hooks/useTranslation';
export default function Legal(){
 const {slug}=useParams(),{lang}=useTranslation();const [doc,setDoc]=useState(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;if(!['privacy','terms'].includes(slug)){setError('Page introuvable.');return;}
 apiFetch('/api/pages/legal.'+slug,{lang}).then(d=>live&&setDoc(d)).catch(()=>live&&setError('Ce contenu n’est pas encore renseigné.'));return()=>{live=false;};},[slug,lang]);
 return <section className="max-w-3xl mx-auto px-6 pt-28 pb-12"><h1 className="text-2xl font-bold">{doc?.title || (slug==='privacy'?'Confidentialité':'Conditions')}</h1>{error && <p>{error}</p>}{[doc?.content,doc?.content2,doc?.content3].map((v,i)=><p key={i} className="whitespace-pre-wrap">{v}</p>)}</section>;
}
