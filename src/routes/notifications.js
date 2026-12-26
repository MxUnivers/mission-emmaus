import { Router } from 'express';
import { auth, isManagementRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Event } from '../models/Event.js';
import { Video } from '../models/Video.js';
import { GalleryImage, GalleryFolder } from '../models/Gallery.js';
import { User } from '../models/User.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { liveEvents } from '../services/live.js';
import { canReceiveState } from '../services/stateUpdates.js';
import { resolveDoc } from '../models/helpers/i18n.js';

const router=Router();
router.use(auth);
router.get('/',asyncHandler(async(req,res)=>{
  if(req.user.notificationsEnabled===false)return res.json({data:[],unread:0});
  const since=req.user.notificationReadAt || req.user.createdAt || new Date();
  const recent={$or:[{publishedAt:{$gt:since}},{publishedAt:null,createdAt:{$gt:since}}]};
  const visible={isPublished:true,isDeleted:{$ne:true},...recent};
  const sort={publishedAt:-1,createdAt:-1};
  const [events,videos,images,contacts]=await Promise.all([
    Event.find(visible).sort(sort).limit(50).lean(),
    Video.find(visible).sort(sort).limit(50).lean(),
    GalleryImage.find({isDeleted:{$ne:true},...recent}).sort(sort).limit(50).lean(),
    isManagementRole(req.user.role)?ContactMessage.find({createdAt:{$gt:since}})
      .select('subject createdAt').sort({createdAt:-1}).limit(50).lean():[]
  ]);
  const folders=await GalleryFolder.find({_id:{$in:images.map(i=>i.folder)},isPublished:true,isDeleted:{$ne:true}}).lean();
  const map=new Map(folders.map(f=>[String(f._id),f]));
  const date=d=>d.publishedAt || d.createdAt;
  const rows=[
    ...events.map(d=>({id:d._id,type:'event',title:d.title,url:'/events/'+d._id,date:date(d)})),
    ...videos.map(d=>({id:d._id,type:'video',title:d.title,url:'/videos?video='+d._id,date:date(d)})),
    ...images.filter(d=>map.has(String(d.folder))).map(d=>({id:d._id,type:'gallery',title:map.get(String(d.folder)).name,url:'/gallery/'+d.folder,date:date(d)})),
    ...contacts.map(d=>({id:d._id,type:'contact',title:d.subject,url:'/admin/messages?message='+d._id,date:d.createdAt}))
  ].sort((a,b)=>b.date-a.date).slice(0,50);
  res.json({data:resolveDoc(rows,req.lang),unread:rows.length});
}));
router.post('/read',asyncHandler(async(req,res)=>{
  await User.updateOne({_id:req.user._id},{$set:{notificationReadAt:new Date()}});
  res.json({ok:true});
}));
router.get('/stream',(req,res)=>{
  res.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
  res.flushHeaders();res.write(': connected\n\n');
  const send=data=>{
    if(res.writableEnded || res.destroyed){cleanup();return;}
    if(data.type==='state'){
      if(canReceiveState(req.user.role,data.id))res.write('data: '+JSON.stringify(data)+'\n\n');
      return;
    }
    if(data.type==='account'){
      if(String(data.id)===String(req.user._id)){cleanup();res.end();}
      return;
    }
    if(data.type==='contact' && !isManagementRole(req.user.role))return;
    if(req.user.notificationsEnabled!==false)res.write('data: '+JSON.stringify(data)+'\n\n');
  };
  liveEvents.on('publication',send);
  const heartbeat=setInterval(()=>{if(!res.writableEnded && !res.destroyed)res.write(': heartbeat\n\n');},20000);
  const lifetime=setTimeout(()=>{cleanup();res.end();},300000);
  heartbeat.unref();lifetime.unref();
  const cleanup=()=>{clearInterval(heartbeat);clearTimeout(lifetime);liveEvents.off('publication',send);};
  res.once('close',cleanup);
  res.once('error',cleanup);
  req.once('aborted',cleanup);
});
export default router;
