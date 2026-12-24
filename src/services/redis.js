import { connectLive, closeLive, liveReady } from './live.js';
import { createClient } from 'redis';
let client;
export async function connectRedis() {
  if(!process.env.REDIS_URL || client?.isOpen)return;
  const current=createClient({url:process.env.REDIS_URL,socket:{
    connectTimeout:5000,reconnectStrategy:retries=>Math.min(1000*2**Math.min(retries,5),30000)
  }});
  client=current;
  current.on('error',e=>console.error('Redis:',e.message));
  current.on('ready',()=>{connectLive(current).catch(e=>console.error('Notifications Redis:',e.message));});
  // Le serveur HTTP démarre pendant les tentatives. /api/ready reste en 503 jusqu’à la connexion.
  current.connect().catch(e=>console.error('Cache Redis indisponible:',e.message));
}
export async function cached(key,load,ttl=30) {
  if(!client?.isReady) return load();
  let name;
  try {
    const version=await client.get('emmaus:version') || '0';
    name='emmaus:cache:'+version+':'+key;
    const hit=await client.get(name);
    if(hit) return JSON.parse(hit);
  } catch { return load(); }
  const value=await load();
  if(value.status===200) await client.set(name,JSON.stringify(value),{EX:ttl}).catch(()=>{});
  return value;
}
export async function invalidateCache() {
  if(client?.isReady) await client.incr('emmaus:version').catch(()=>{});
}
export function redisReady(){return Boolean(client?.isReady && liveReady());}
export async function closeRedis() {
  await closeLive();
  if(client?.isReady)await client.quit();
  else if(client?.isOpen)client.destroy();
  client=undefined;
}
