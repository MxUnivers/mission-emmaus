import { Event } from '../models/Event.js';
import { Video } from '../models/Video.js';
import { GalleryFolder, GalleryImage } from '../models/Gallery.js';
import { ContactMessage } from '../models/ContactMessage.js';
import nodemailer from 'nodemailer';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { MailJob } from '../models/MailJob.js';
import { NewsletterSubscriber } from '../models/NewsletterSubscriber.js';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { SUPPORTED_LANGS } from '../models/helpers/i18n.js';
import { newsletterMessages } from './newsletterMessages.js';
import { smtpConfigured, smtpOptions } from '../config/smtp.js';

export function actionToken(id,purpose,version) {
  return jwt.sign({sub:String(id),purpose,version},env.jwtSecret,{expiresIn:purpose==='unsubscribe'?'365d':purpose==='activate-account'?'7d':'1h',issuer:'emmaus'});
}
export function verifyAction(token,purpose) {
  const payload=jwt.verify(token,env.jwtSecret,{issuer:'emmaus'});
  if(payload.purpose!==purpose) throw new Error('Lien invalide.');
  return payload;
}
export function actionUrl(path,token,language) {
  const base=(process.env.PUBLIC_SITE_URL || env.frontendUrl.split(',')[0]).replace(/\/$/,'');
  return base+path+'?token='+encodeURIComponent(token)+(path==='/newsletter' ? '&action='+encodeURIComponent(jwt.decode(token)?.purpose || '') : '')+
    (SUPPORTED_LANGS.includes(language)?'&locale='+language:'');
}
export async function enqueue({key=randomUUID(),...job}) {
  await MailJob.updateOne({key},{$setOnInsert:{key,...job}},{upsert:true});
}
export async function notifyContact(message) {
  const admins=await User.find({role:{$in:['superadmin','admin','support','editor']},isActive:true,emailNotifications:{$ne:false},notificationsEnabled:{$ne:false}}).select('email').lean();
  await Promise.all(admins.map(a=>enqueue({key:'contact:'+message._id+':'+a._id,to:a.email,kind:'contact',subject:'Nouveau message — '+message.subject,text:message.name+' ('+message.email+')\n'+message.message})));
}
export async function notifyPublication(type,doc) {
  const subscribers=await NewsletterSubscriber.find({status:'active'}).lean();
  const paths={event:'/events/',video:'/videos',gallery:'/gallery/','gallery-photo':'/gallery/'};
  for (const s of subscribers) {
    const labels=newsletterMessages(s.language);
    const title=typeof (doc.title || doc.name)==='string' ? (doc.title || doc.name) : (doc.title || doc.name)?.[s.language] || (doc.title || doc.name)?.fr || 'Nouvelle publication';
    const base=(process.env.PUBLIC_SITE_URL || env.frontendUrl.split(',')[0]).replace(/\/$/,'');
    const link=base+(type==='video'?'/videos?video='+doc._id:
      (paths[type] || '/')+(type==='gallery-photo'?doc.folder:doc._id));
    await enqueue({key:type+':'+doc._id+':'+s._id,to:s.email,subscriber:s._id,kind:'newsletter',subject:title,text:title+'\n'+link+'\n'+labels.unsubscribe+' : '+actionUrl('/newsletter',actionToken(s._id,'unsubscribe'),s.language)});
  }
}
// Les marqueurs restent en base si la file ou SMTP est temporairement indisponible.
export async function dispatchPending() {
  const tasks=[
    [ContactMessage,notifyContact],
    [Event,d=>d.isPublished?notifyPublication('event',d):false],
    [Video,d=>d.isPublished?notifyPublication('video',d):false],
    [GalleryImage,async d=>{
      const folder=await GalleryFolder.findById(d.folder).lean();
      if(!folder?.isPublished) return false;
      await notifyPublication('gallery-photo',{_id:d._id,folder:folder._id,name:folder.name});
    }]
  ];
  for(const [model,send] of tasks) {
    const docs=await model.find({notificationPending:true}).limit(100).lean();
    for(const doc of docs) {
      try {
        if(await send(doc)===false) continue;
        await model.updateOne({_id:doc._id},{$set:{notificationPending:false,notifiedAt:new Date()}});
      } catch(e) { console.error('Notification en attente:',e.message); }
    }
  }
}
let timer, running=false, transport;
export async function processMail() {
  if(running || !smtpConfigured()) return;
  running=true;
  try {
    if(!transport) transport=nodemailer.createTransport(smtpOptions());
    for(let i=0;i<50;i++) {
      const now=new Date();
      const job=await MailJob.findOneAndUpdate({$or:[{status:'pending',nextAt:{$lte:now}},{status:'sending',leaseUntil:{$lte:now}}]},{$set:{status:'sending',leaseUntil:new Date(Date.now()+120000)},$inc:{attempts:1}},{new:true,sort:{createdAt:1}});
      if(!job) break;
      try {
        if(job.kind==='newsletter'){
          const subscriber=await NewsletterSubscriber.findOne({_id:job.subscriber,status:'active'}).select('user').lean();
          if(!subscriber || (subscriber.user && !await User.exists({_id:subscriber.user,isActive:true,emailNotifications:{$ne:false},notificationsEnabled:{$ne:false}}))){
            job.status='cancelled';await job.save();continue;
          }
        }
        if(job.kind==='member' && !await User.exists({_id:job.user,isActive:true,emailNotifications:{$ne:false},notificationsEnabled:{$ne:false}})) {
          job.status='cancelled';await job.save();continue;
        }
        if(job.kind==='invitation' && !await User.exists({_id:job.user,isActive:true,invitationPending:true,tokenVersion:job.tokenVersion})) {
          job.status='cancelled';await job.save();continue;
        }
        if(job.kind==='contact' && !await User.exists({email:job.to,role:{$in:['superadmin','admin','support','editor']},isActive:true,emailNotifications:{$ne:false},notificationsEnabled:{$ne:false}})) {
          job.status='cancelled'; await job.save(); continue;
        }
        await transport.sendMail({from:process.env.MAIL_FROM,to:job.to,subject:job.subject,text:job.text});
        job.status='sent'; job.lastError=undefined; await job.save();
      } catch(e) {
        job.status='pending'; job.lastError=String(e.message).slice(0,300);
        job.nextAt=new Date(Date.now()+Math.min(3600000,5000*2**Math.min(job.attempts,10)));
        await job.save();
      }
    }
  } catch(e) { console.error('Courrier:',e.message); }
  finally {running=false;}
}
let dispatching=false;
async function tick() {
  if(dispatching) return;
  dispatching=true;
  try { await dispatchPending(); await processMail(); }
  catch(e) { console.error('Notifications:',e.message); }
  finally {dispatching=false;}
}
export function startMailWorker() { timer=setInterval(tick,5000); timer.unref(); tick(); }
export function stopMailWorker() {clearInterval(timer); transport?.close();}



