// Contrôle les images publiques par requêtes HEAD, sans télécharger leur contenu.
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const api='https://emmaus.joyce-africa-shop.com';
const hosts=['imagekit.io','cloudinary.com','unsplash.com','wikimedia.org','wikipedia.org','ytimg.com','youtube.com'];

export function allowedImageUrl(value){
  try{
    const url=new URL(value);
    return url.protocol==='https:' && !url.username && !url.password && !url.port &&
      hosts.some(host=>url.hostname===host || url.hostname.endsWith('.'+host)) ? url : null;
  }catch{return null;}
}

export async function checkImage(value,fetcher=fetch){
  let url=allowedImageUrl(value);
  if(!url)return 'hôte non vérifié';
  try{
    for(let redirects=0;redirects<=3;redirects++){
      const response=await fetcher(url,{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(15000)});
      if([301,302,303,307,308].includes(response.status)){
        const next=response.headers.get('location');
        url=next && allowedImageUrl(new URL(next,url));
        if(!url)return 'redirection non vérifiée';
        continue;
      }
      if(!response.ok)return 'HTTP '+response.status;
      return /^image\//i.test(response.headers.get('content-type') || '')?'OK':'type non vérifié';
    }
    return 'trop de redirections';
  }catch{return 'connexion impossible';}
}

export async function collectPublicImages(fetcher=fetch){
  async function read(path){
    const response=await fetcher(api+path,{redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('API publique HTTP '+response.status);
    return response.json();
  }
  async function list(path){
    const rows=[];
    for(let page=1;page<=100;page++){
      const result=await read(path+(path.includes('?')?'&':'?')+'limit=100&page='+page);
      if(!Array.isArray(result.data))throw Error('Liste publique invalide.');
      rows.push(...result.data);
      if(page>=(result.pagination?.pages || 1))return rows;
    }
    throw Error('Pagination publique trop longue.');
  }
  const images=new Map();
  function add(value,label){if(typeof value==='string' && value.trim()){
    const url=value.trim();images.set(url,[...(images.get(url) || []),label]);
  }}
  const settings=await read('/api/settings');
  add(settings.logo,'logo');add(settings.newsletterImage,'newsletter');add(settings.pastor?.photo,'pasteur');
  for(const page of await list('/api/pages?published=true')){
    add(page.image,'page '+page.key);
    for(const item of page.items || [])add(item.image,'élément '+page.key);
  }
  for(const resource of ['events','programs','communities','videos'])for(const row of await list('/api/'+resource+'?published=true')){
    add(row.image,resource+' '+row._id);add(row.thumbnail,resource+' '+row._id);
  }
  for(const folder of await list('/api/gallery/folders?published=true')){
    add(folder.coverImage,'couverture '+folder._id);
    const detail=await read('/api/gallery/folders/'+encodeURIComponent(folder._id));
    for(const image of detail.images || [])add(image.imageUrl,'photo '+image._id);
  }
  return images;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const images=[...await collectPublicImages()];
    const results=[];
    for(let i=0;i<images.length;i+=6){
      results.push(...await Promise.all(images.slice(i,i+6).map(async ([url,labels])=>({labels,status:await checkImage(url)}))));
    }
    const unresolved=results.filter(r=>r.status!=='OK');
    console.log(JSON.stringify({images:results.length,verified:results.length-unresolved.length,unresolved},null,2));
    if(unresolved.length)process.exitCode=1;
  }catch(error){console.error('Contrôle des images publiques interrompu · '+error.name);process.exitCode=1;}
}
