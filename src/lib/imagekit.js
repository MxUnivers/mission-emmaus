import { apiFetch } from './api';
export async function uploadFile(file, folder='/mission-emmaus/documents', maxMb=20) {
  if(file.size>maxMb*1024*1024) throw new Error('Fichier trop volumineux ('+maxMb+' Mo maximum).');


  const auth=await apiFetch('/api/uploads/upload-auth',{method:'POST'});
  const data=new FormData();
  data.append('file',file); data.append('fileName',file.name);
  for(const k of ['publicKey','token','expire','signature']) data.append(k,String(auth[k]));
  data.append('folder',folder);
  const response=await fetch('https://upload.imagekit.io/api/v1/files/upload',{method:'POST',body:data});
  const result=await response.json();
  if(!response.ok) throw new Error(result.message || 'Envoi ImageKit impossible.');
  return result.url;
}

export async function uploadImage(file) {
  if(!file.type.startsWith('image/')) throw new Error('Sélectionnez une image.');
  return uploadFile(file,'/mission-emmaus/galleries');
}

export async function uploadVideo(file){
  if(!file.type.startsWith('video/')) throw new Error('Sélectionnez une vidéo.');
  return uploadFile(file,'/mission-emmaus/videos',200);
}
