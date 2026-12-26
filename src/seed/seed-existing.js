import 'dotenv/config';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { env } from '../config/env.js';
import { Program } from '../models/Program.js';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { Community } from '../models/Community.js';
mongoose.set('autoCreate',false);
mongoose.set('autoIndex',false);
const local=v=>typeof v==='string'?{fr:v}:v || {};
async function main(){
 if(!process.env.MONGO_URI || !process.env.EXPECTED_MONGO_DB)throw new Error('MONGO_URI et EXPECTED_MONGO_DB sont requis.');
 await mongoose.connect(env.mongoUri);
 if(mongoose.connection.name!==process.env.EXPECTED_MONGO_DB)throw new Error('Base inattendue.');
 const existing=new Set((await mongoose.connection.db.listCollections({}, {nameOnly:true}).toArray()).map(c=>c.name));
 for(const n of ['programs','communities','galleryfolders','galleryimages']) if(!existing.has(n)) throw new Error('Collection existante requise : '+n);
 const web=path.resolve(process.cwd(),'../mission-emmaus-web/src/mocks/data.js');
 const {mockPrograms,mockCommunities,mockGalleryFolders}=await import(pathToFileURL(web).href);
 if(await Program.countDocuments()===0) {
   const docs=mockPrograms.map((p,order)=>({title:local(p.title),description:local(p.description),location:local(p.location),day:local(p.day),startTime:p.startTime || '',endTime:p.endTime || '',category:p.category || '',order,isPublished:false}));
   await Program.insertMany(docs);console.log('Programmes créés :',docs.length);
 } else console.log('Programmes existants conservés.');
 if(await Community.countDocuments()===0) {
   const docs=mockCommunities.map((c,order)=>({name:local(c.name),description:local(c.description),leader:c.leader || '',day:local(c.day),time:c.time || '',image:c.image || '',order,isPublished:false}));
   await Community.insertMany(docs);console.log('Communautés créées :',docs.length);
 } else console.log('Communautés existantes conservées.');
 if(await GalleryFolder.countDocuments()===0) {
   for(const [order,f] of mockGalleryFolders.entries()){
     const imageUrl=f.coverImage || f.cover_image;
     if(!/^https?:\/\//.test(imageUrl || '')) continue;
     const folder=await GalleryFolder.create({name:local(f.name),description:local(f.description),coverImage:imageUrl,imageCount:1,order,isPublished:false});
     await GalleryImage.create({folder:folder._id,imageUrl,caption:local(f.name),order:0});
   }
   console.log('Galeries de démonstration initialisées.');
 } else console.log('Galeries existantes conservées.');

}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
