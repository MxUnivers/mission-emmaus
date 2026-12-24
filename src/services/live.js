import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
export const liveEvents=new EventEmitter();
liveEvents.setMaxListeners(0);
const instance=randomUUID();
let publisher,subscriber,subscribed=false;
export async function connectLive(redisClient){
 if(!redisClient?.isReady)return;
 publisher=redisClient;subscriber=redisClient.duplicate();
 subscriber.on('error',e=>console.error('Redis notifications:',e.message));
 try{await subscriber.connect();await subscriber.subscribe('emmaus:publications',raw=>{
   try{const msg=JSON.parse(raw);if(msg.instance!==instance)liveEvents.emit('publication',msg.data);}catch{}
 });subscribed=true;}catch(e){console.error('Abonnement Redis:',e.message);}
}
export function announce(type,id){
 const data={type,id:String(id)};
 liveEvents.emit('publication',data);
 if(publisher?.isReady) publisher.publish('emmaus:publications',JSON.stringify({instance,data})).catch(()=>{});
}
export function liveReady(){return Boolean(subscribed && subscriber?.isReady);}
export async function closeLive(){subscribed=false;if(subscriber?.isOpen)await subscriber.quit();}

