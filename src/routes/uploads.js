import { Router, raw } from 'express';
import { randomUUID, createHmac } from 'node:crypto';
import { auth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
const router=Router();
router.post('/upload-auth', auth, requireRole('admin','editor'), (_req,res) => {
  const { IMAGEKIT_PUBLIC_KEY: publicKey, IMAGEKIT_PRIVATE_KEY: privateKey, IMAGEKIT_URL_ENDPOINT: urlEndpoint } = process.env;
  if (!publicKey || !privateKey || !urlEndpoint) return res.status(503).json({message:'ImageKit non configuré sur le serveur.'});
  const token=randomUUID();
  const expire=Math.floor(Date.now()/1000)+300;
  const signature=createHmac('sha1',privateKey).update(token+expire).digest('hex');
  res.json({token,expire,signature,publicKey,urlEndpoint});
});
const buckets=new Map();
router.post('/contact-image',raw({type:['image/jpeg','image/png','image/webp'],limit:'5mb'}),asyncHandler(async(req,res)=>{
  const key=req.ip,now=Date.now(),bucket=buckets.get(key);
  if(bucket && now-bucket.start<3600000 && bucket.count>=5) return res.status(429).json({message:'Limite de pièces jointes atteinte.'});
  if(!bucket || now-bucket.start>=3600000) buckets.set(key,{start:now,count:1});else bucket.count++;
  const b=req.body;
  if(!Buffer.isBuffer(b) || !(b.subarray(0,3).equals(Buffer.from([255,216,255])) || b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || (b.toString('ascii',0,4)==='RIFF' && b.toString('ascii',8,12)==='WEBP'))) return res.status(400).json({message:'Image JPEG, PNG ou WebP requise.'});
  if(!process.env.IMAGEKIT_PRIVATE_KEY) return res.status(503).json({message:'ImageKit non configuré.'});
  const form=new FormData();form.append('file',new Blob([b],{type:req.get('content-type')}),randomUUID());
  form.append('fileName',randomUUID()+({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[req.get('content-type')] || '.jpg'));
  form.append('folder','/mission-emmaus/contact');
  const r=await fetch('https://upload.imagekit.io/api/v1/files/upload',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(process.env.IMAGEKIT_PRIVATE_KEY+':').toString('base64')},body:form});
  const data=await r.json();if(!r.ok) return res.status(502).json({message:'Envoi de la pièce jointe impossible.'});
  res.status(201).json({url:data.url});
}));
export default router;
