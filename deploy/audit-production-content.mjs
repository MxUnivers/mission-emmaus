// Audit en lecture seule. Aucune donnée de compte ou URL de connexion n’est affichée.
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { selectDatabase } from './target-mongo.mjs';
import { SUPPORTED_LANGS } from '../src/models/helpers/i18n.js';

dotenv.config({quiet:true});
const collections=['pagecontents','sitesettings','translations','events','videos','galleryfolders','galleryimages',
  'programs','communities','users','newslettersubscribers','contactmessages','mailjobs'];
const requiredPages=['home.hero','home.pastor','home.cta','about.hero','about.history','about.vision',
  'about.mission','about.pastor','about.goals','about.face-to-face','communities.hero','communities.intro',
  'communities.cta','programs.hero','programs.cta','events.hero','gallery.hero','videos.hero','videos.subscribe',
  'contact.hero','contact.info','contact.map','footer.about'];
const presentText=value=>typeof value==='string' && Boolean(value.trim());
const validUrl=value=>{try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}};
const localized=value=>typeof value==='string'?{fr:value}:value || {};

export async function auditContent(db){
  const existing=new Set((await db.listCollections({}, {nameOnly:true}).toArray()).map(c=>c.name));
  const report={missingCollections:collections.filter(name=>!existing.has(name)),pages:{},media:{},
    settings:{},translations:{},accounts:{},mail:{}};
  const rows=async(name,projection)=>existing.has(name)?db.collection(name).find({}, {projection}).toArray():[];
  const pages=await rows('pagecontents',{key:1,isPublished:1,title:1,subtitle:1,content:1,content2:1,content3:1});
  const byKey=new Map(pages.map(p=>[p.key,p]));
  report.pages={total:pages.length,published:pages.filter(p=>p.isPublished===true).length,
    missing:requiredPages.filter(key=>!byKey.has(key)),
    drafts:requiredPages.filter(key=>byKey.has(key) && byKey.get(key).isPublished!==true),
    values:pages.filter(p=>p.key?.startsWith('about.values.')).length,
    missingTranslations:Object.fromEntries(SUPPORTED_LANGS.map(lang=>[lang,pages.reduce((count,p)=>count+
      ['title','subtitle','content','content2','content3'].filter(field=>{
        const value=localized(p[field]);return presentText(value.fr) && !presentText(value[lang]);
      }).length,0)]))};

  for(const name of ['events','videos','programs','communities','galleryfolders']){
    const docs=await rows(name,{isPublished:1,isDeleted:1,order:1,image:1,videoUrl:1,coverImage:1});
    const visible=docs.filter(d=>d.isPublished===true && d.isDeleted!==true);
    const imageKey=name==='galleryfolders'?'coverImage':name==='videos'?'videoUrl':'image';
    report.media[name]={total:docs.length,published:visible.length,
      invalidOrder:docs.filter(d=>d.order!=null && (!Number.isFinite(d.order)||d.order<0||d.order>9999)).length,
      publishedWithoutMedia:visible.filter(d=>!validUrl(d[imageKey])).length};
  }
  if(existing.has('galleryimages') && existing.has('galleryfolders')){
    const folders=await rows('galleryfolders',{_id:1});
    const ids=new Set(folders.map(f=>String(f._id)));
    const groups=await db.collection('galleryimages').aggregate([{$group:{_id:'$folder',count:{$sum:1}}}]).toArray();
    report.media.galleryImages={total:groups.reduce((n,g)=>n+g.count,0),
      orphanPhotos:groups.filter(g=>!ids.has(String(g._id))).reduce((n,g)=>n+g.count,0),
      foldersOverLimit:groups.filter(g=>g.count>10).length,
      missingUrl:await db.collection('galleryimages').countDocuments({$or:[{imageUrl:''},{imageUrl:null}]})};
  }
  const settings=await rows('sitesettings',{siteName:1,logo:1,addresses:1,address:1,whatsappNumbers:1,whatsapp:1,
    social:1,footerText:1,slogan:1,homeMediaOrder:1});
  const s=settings[0] || {};
  report.settings={count:settings.length,hasName:presentText(s.siteName),hasLogo:validUrl(s.logo),
    hasAddress:Boolean(s.address || s.addresses?.length),hasWhatsapp:Boolean(s.whatsapp || s.whatsappNumbers?.length),
    socialLinks:Object.values(s.social || {}).filter(validUrl).length,hasFooterText:Boolean(localized(s.footerText).fr),
    mediaOrderConfigured:Array.isArray(s.homeMediaOrder) && s.homeMediaOrder.length===3 &&
      ['gallery','videos','events'].every(k=>s.homeMediaOrder.includes(k))};
  const translations=await rows('translations',{values:1});
  report.translations={total:translations.length,missing:Object.fromEntries(SUPPORTED_LANGS.map(lang=>[
    lang,translations.filter(t=>!presentText(t.values?.[lang])).length]))};
  const known=new Map();
  for(const row of translations){
    const values=localized(row.values),source=presentText(values.fr)?values.fr.trim():'';
    if(source)known.set(source,[...(known.get(source) || []),values]);
  }
  report.pages.exactMatchesForMissingTranslations=Object.fromEntries(SUPPORTED_LANGS.map(lang=>[lang,
    pages.reduce((count,page)=>count+['title','subtitle','content','content2','content3'].filter(field=>{
      const values=localized(page[field]);
      if(!presentText(values.fr) || presentText(values[lang]))return false;
      const matches=new Set((known.get(values.fr.trim()) || []).map(v=>v[lang]).filter(presentText).map(v=>v.trim()));
      return matches.size===1;
    }).length,0)]));
  if(existing.has('users')){
    const roles=await db.collection('users').aggregate([{$group:{_id:'$role',count:{$sum:1}}}]).toArray();
    report.accounts.roles=Object.fromEntries(roles.filter(r=>typeof r._id==='string').map(r=>[r._id,r.count]));
    report.accounts.activeSuperadmins=await db.collection('users').countDocuments({role:'superadmin',isActive:true});
  }
  if(existing.has('newslettersubscribers'))report.accounts.confirmedSubscribers=await db.collection('newslettersubscribers').countDocuments({status:'active'});
  if(existing.has('mailjobs')){
    const jobs=await db.collection('mailjobs').aggregate([{$group:{_id:'$status',count:{$sum:1}}}]).toArray();
    report.mail=Object.fromEntries(jobs.filter(j=>typeof j._id==='string').map(j=>[j._id,j.count]));
  }
  return report;
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const uri=selectDatabase(process.env.MONGO_URI,'emmaus');
    const client=new mongoose.mongo.MongoClient(uri,{serverSelectionTimeoutMS:15000});
    try{
      await client.connect();
      if(client.db().databaseName!=='emmaus')throw Error('Base inattendue.');
      const report=await auditContent(client.db());
      console.log(JSON.stringify(report,null,2));
      if(report.missingCollections.length || report.media.galleryImages?.orphanPhotos || report.media.galleryImages?.foldersOverLimit)
        process.exitCode=1;
    }finally{await client.close();}
  }catch(error){console.error('Audit interrompu · '+error.name);process.exitCode=1;}
}
