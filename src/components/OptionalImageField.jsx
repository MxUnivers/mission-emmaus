import { useEffect, useRef, useState } from 'react';
import { uploadImage } from '../lib/imagekit';

// Les fichiers restent sur l’appareil jusqu’à l’enregistrement du formulaire.
export function useImageDrafts(){
  const entries=useRef({}),[files,setFiles]=useState({});
  function publish(){setFiles(Object.fromEntries(Object.entries(entries.current).map(([key,v])=>[key,v.file])));}
  function select(key,file){
    if(file)entries.current[key]={file};else delete entries.current[key];
    publish();
  }
  function clear(){entries.current={};publish();}
  function removeItem(index){
    const next={};
    for(const [key,value] of Object.entries(entries.current)){
      const match=/^item:(\d+)$/.exec(key);
      if(!match)next[key]=value;
      else if(Number(match[1])!==index)next['item:'+(Number(match[1])>index?Number(match[1])-1:Number(match[1]))]=value;
    }
    entries.current=next;publish();
  }
  async function resolve(){
    const result={};
    for(const [key,entry] of Object.entries(entries.current)){
      if(!entry.url)entry.url=await uploadImage(entry.file);
      result[key]=entry.url;
    }
    return result;
  }
  return {files,select,clear,removeItem,resolve};
}

export default function OptionalImageField({label='Image',name,value='',onChange,file,onFile,onFileSelected,disabled=false}){
  const [local,setLocal]=useState(''),[error,setError]=useState(''),[failed,setFailed]=useState(false);
  const input=useRef(null);
  useEffect(()=>{
    if(!file){setLocal('');return;}
    const url=URL.createObjectURL(file);setLocal(url);return()=>URL.revokeObjectURL(url);
  },[file]);
  const preview=local || (/^(https?:\/\/|\/(?!\/))/i.test(value)?value:'');
  useEffect(()=>{setFailed(false);},[preview]);
  function choose(selected){
    setError('');if(!selected){onFile(null);return;}
    if(!selected.type.startsWith('image/') || selected.size>20*1024*1024){
      setError('Choisissez une image de 20 Mo maximum.');if(input.current)input.current.value='';return;
    }
    onFile(selected);onFileSelected?.(selected);
  }
  function clearFile(){onFile(null);if(input.current)input.current.value='';setError('');}
  return <fieldset className="space-y-2 rounded-lg border p-3"><legend className="px-2 font-semibold">{label} facultative</legend>
    <label className="block text-sm">URL de l’image<input name={name} type="url" value={value} disabled={disabled}
      className="mt-1 w-full rounded border p-2" onChange={e=>{clearFile();onChange(e.target.value);}}/></label>
    <label className="block text-sm">Choisir une image sur cet appareil<input ref={input} type="file" accept="image/*" disabled={disabled}
      className="mt-1 block w-full" onChange={e=>choose(e.target.files?.[0])}/></label>
    {file && <p className="text-xs text-slate-600">{file.name} sera envoyée à l’enregistrement. <button type="button" className="underline" onClick={clearFile}>Retirer la sélection</button></p>}
    {preview && (failed?<p className="text-sm text-amber-800">Aperçu indisponible. Vérifiez le lien ou le fichier.</p>:
      <img src={preview} alt="Aperçu de l’image" onError={()=>setFailed(true)} className="max-h-48 w-full rounded bg-slate-50 object-contain"/>)}
    {value && !file && <button type="button" disabled={disabled} className="text-sm text-red-700 underline" onClick={()=>onChange('')}>Retirer l’image</button>}
    {!preview && <p className="text-xs text-slate-600">Aucun envoi ne sera effectué sans image sélectionnée.</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </fieldset>;
}
