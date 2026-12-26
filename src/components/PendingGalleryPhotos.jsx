import { useEffect, useRef, useState } from 'react';

function LocalPhoto({file}){
  const [url,setUrl]=useState('');
  useEffect(()=>{const next=URL.createObjectURL(file);setUrl(next);return()=>URL.revokeObjectURL(next);},[file]);
  return url?<img src={url} alt={'Aperçu de '+file.name} className="aspect-square w-full rounded object-cover"/>:null;
}

export default function PendingGalleryPhotos({count,onUpload,onFinished,onBusy}){
  const [pending,setPending]=useState([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const sequence=useRef(0);
  function select(e){
    const files=Array.from(e.target.files || []);e.target.value='';setError('');
    if(files.some(f=>!f.type.startsWith('image/') || f.size>20*1024*1024)){
      setError('Choisissez des images de 20 Mo maximum.');return;
    }
    if(count+pending.length+files.length>10){setError('Maximum 10 photos par galerie.');return;}
    setPending(p=>[...p,...files.map(file=>({file,id:++sequence.current}))]);
  }
  function move(index,step){setPending(p=>{const next=index+step;if(next<0 || next>=p.length)return p;
    const copy=[...p];[copy[index],copy[next]]=[copy[next],copy[index]];return copy;});}
  async function send(){
    if(!pending.length)return;
    setBusy(true);onBusy(true);setError('');
    try{
      for(let i=0;i<pending.length;i++){
        const photo=pending[i];await onUpload(photo.file,i);
        setPending(p=>p.filter(item=>item.id!==photo.id));
      }
    }catch(e){setError(e.message);}
    finally{try{await onFinished();}catch(e){setError(e.message);}setBusy(false);onBusy(false);}
  }
  return <section className="space-y-3 rounded-lg border bg-white p-4">
    <h3 className="font-semibold">Ajouter des photos</h3>
    <label className="block text-sm">Choisir des photos sur cet appareil<input type="file" accept="image/*" multiple
      disabled={busy || count+pending.length>=10} onChange={select} className="mt-2 block"/></label>
    {pending.length>0 && <><p className="text-sm text-slate-600">Vérifiez les aperçus et leur ordre avant l’envoi.</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{pending.map((photo,index)=><article key={photo.id} className="space-y-2 rounded border p-2">
        <LocalPhoto file={photo.file}/><p className="break-words text-xs">{photo.file.name}</p>
        <div className="flex flex-wrap gap-2"><button disabled={busy || index===0} onClick={()=>move(index,-1)} aria-label={'Monter l’aperçu '+(index+1)}>↑</button>
          <button disabled={busy || index===pending.length-1} onClick={()=>move(index,1)} aria-label={'Descendre l’aperçu '+(index+1)}>↓</button>
          <button disabled={busy} onClick={()=>setPending(p=>p.filter(item=>item.id!==photo.id))}>Retirer</button></div>
      </article>)}</div>
      <button disabled={busy || count+pending.length>10} onClick={send} className="rounded bg-amber-500 px-4 py-2">{busy?'Envoi…':'Envoyer les photos'}</button>
    </>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
  </section>;
}
