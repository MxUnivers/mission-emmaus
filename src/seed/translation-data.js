import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';

export function flattenTranslations(translations){
  const entries=new Map();
  function walk(node,path,namespace,lang){
    if(typeof node==='string'){
      if(!path.length)return;
      const key=path.join('.'),id=namespace+'\0'+key;
      const entry=entries.get(id) || {namespace,key,values:{}};
      entry.values[lang]=node;entries.set(id,entry);return;
    }
    if(node && typeof node==='object'){
      for(const [part,value] of Object.entries(node))walk(value,[...path,part],namespace,lang);
    }
  }
  for(const lang of SUPPORTED_LANGS){
    for(const [namespace,values] of Object.entries(translations[lang] || {}))walk(values,[],namespace,lang);
  }
  return [...entries.values()];
}

export async function insertMissingTranslations(Translation,translations){
  const entries=flattenTranslations(translations),now=new Date();
  if(!entries.length)return 0;
  const operations=entries.map(({namespace,key,values})=>{
    const localized=Object.fromEntries(SUPPORTED_LANGS.map(lang=>[lang,values[lang] || values.fr || values.en || '']));
    return {updateOne:{filter:{namespace,key},update:{$setOnInsert:{
      namespace,key,values:localized,createdAt:now,updatedAt:now
    }},upsert:true}};
  });
  const result=await Translation.bulkWrite(operations,{timestamps:false});
  return result.upsertedCount;
}
