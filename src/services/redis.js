import { connectLive, closeLive, liveReady } from './live.js';
import { createClient } from 'redis';
let client;
export async function connectRedis() {
  if(!process.env.REDIS_URL) return;
  client=createClient({url:process.env.REDIS_URL,socket:{connectTimeout:5000,reconnectStrategy:retries=>retries<3?Math.min(1000*(retries+1),5000):new Error('Redis indisponible.')}});
  client.on('error',e=>console.error('Redis:',e.message));
  try {await client.connect();await connectLive(client);} catch(e) {console.error('Cache Redis indisponible:',e.message);client=undefined;}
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
export async function closeRedis() {await closeLive();if(client?.isOpen) await client.quit();}
