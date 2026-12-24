import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
export const liveEvents=new EventEmitter();
liveEvents.setMaxListeners(0);
const instance=randomUUID();
let publisher,subscriber,subscribed=false,retryTimer,retryDelay=1000;
export async function connectLive(redisClient){
 if(!redisClient?.isReady)return;
 publisher=redisClient;
 if(subscriber)return;
 const candidate=redisClient.duplicate();
 subscriber=candidate;
 candidate.on('error',e=>console.error('Redis notifications:',e.message));
 try{await candidate.connect();await candidate.subscribe('emmaus:publications',raw=>{
   try{const msg=JSON.parse(raw);if(msg.instance!==instance)liveEvents.emit('publication',msg.data);}catch{}
 });
 if(subscriber===candidate){subscribed=true;retryDelay=1000;}
 }catch(e){
   if(subscriber!==candidate)return;
   console.error('Abonnement Redis:',e.message);
   subscriber=undefined;subscribed=false;
   if(candidate.isOpen)candidate.destroy();
   if(publisher?.isReady){
     retryTimer=setTimeout(()=>{retryTimer=undefined;connectLive(publisher).catch(()=>{});},retryDelay);
     retryTimer.unref();retryDelay=Math.min(retryDelay*2,30000);
   }
 }
}
export function announce(type,id){
 const data={type,id:String(id)};
 liveEvents.emit('publication',data);
 if(publisher?.isReady) publisher.publish('emmaus:publications',JSON.stringify({instance,data})).catch(()=>{});
}
export function liveReady(){return Boolean(subscribed && subscriber?.isReady);}
export async function closeLive(){
 clearTimeout(retryTimer);retryTimer=undefined;retryDelay=1000;
 subscribed=false;publisher=undefined;
 const current=subscriber;subscriber=undefined;
 if(current?.isReady){try{await current.quit();}catch{if(current.isOpen)current.destroy();}}
 else if(current?.isOpen)current.destroy();
}

