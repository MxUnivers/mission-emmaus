import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';

const honorific=/^(?:pasteur(?:e)?|pastor|pastore|pfarrer(?:in)?|牧师)\s+/iu;
const escapePattern=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

// Remplace uniquement les noms entiers dans les textes pastoraux, en conservant les titres traduits.
export function pastorNameReplacer(previous,next){
  const oldName=String(previous || '').trim(),newName=String(next || '').trim();
  const oldBare=oldName.replace(honorific,''),newBare=newName.replace(honorific,'');
  if(!oldName || !newName || oldName===newName || /^(?:pasteur(?:e)?|pastor|pastore|pfarrer(?:in)?|牧师)$/iu.test(oldName))return value=>value;
  const terms=[...new Set([oldName,oldBare].filter(v=>v.length>=3))].sort((a,b)=>b.length-a.length);
  if(!terms.length)return value=>value;
  const pattern=new RegExp('(?<![\\p{L}\\p{N}])(?:'+terms.map(escapePattern).join('|')+')(?![\\p{L}\\p{N}])','giu');
  return value=>typeof value==='string'?value.replace(pattern,match=>
    oldName!==oldBare && match.toLocaleLowerCase()===oldName.toLocaleLowerCase()?newName:newBare):value;
}

export function replaceLocalizedName(value,replace){
  if(typeof value==='string')return replace(value);
  if(!value || typeof value!=='object')return value;
  return Object.fromEntries(Object.entries(value).map(([key,text])=>[key,SUPPORTED_LANGS.includes(key)?replace(text):text]));
}

export function pastorPageChanges(page,replace){
  const changes={};
  for(const field of ['title','subtitle','content','content2','content3','ctaLabel','ctaLabel2']){
    if(page[field]==null)continue;
    const updated=replaceLocalizedName(page[field],replace);
    if(JSON.stringify(updated)!==JSON.stringify(page[field]))changes[field]=updated;
  }
  if(Array.isArray(page.items)){
    const items=page.items.map(item=>({...item,title:replaceLocalizedName(item.title,replace),text:replaceLocalizedName(item.text,replace)}));
    if(JSON.stringify(items)!==JSON.stringify(page.items))changes.items=items;
  }
  return changes;
}
