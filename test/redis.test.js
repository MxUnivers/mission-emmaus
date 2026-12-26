import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from 'redis';
import { cached, closeRedis, connectRedis, invalidateCache, redisReady } from '../src/services/redis.js';
import { announce, liveEvents } from '../src/services/live.js';
import { publishStateUpdate } from '../src/services/stateUpdates.js';

// Petit serveur RESP de test. Il vérifie l’adaptateur réseau sans dépendre d’un Redis installé.
function fixture(){
  const sockets=new Set(),values=new Map(),stats={subscriptions:0};
  const bulk=s=>s==null?'$-1\r\n':'$'+Buffer.byteLength(s)+'\r\n'+s+'\r\n';
  const server=net.createServer(socket=>{
    sockets.add(socket);socket.channels=new Set();let buffer=Buffer.alloc(0);
    socket.on('error',()=>{});socket.on('close',()=>sockets.delete(socket));
    socket.on('data',chunk=>{
      buffer=Buffer.concat([buffer,chunk]);
      while(buffer.length){
        let p=0,end=buffer.indexOf('\r\n',p);if(end<0)return;
        if(buffer[p]!==42)throw Error('Commande RESP inattendue');
        const count=Number(buffer.toString('utf8',p+1,end));p=end+2;
        const args=[];
        for(let i=0;i<count;i++){
          end=buffer.indexOf('\r\n',p);if(end<0)return;
          if(buffer[p]!==36)throw Error('Argument RESP inattendu');
          const length=Number(buffer.toString('utf8',p+1,end));p=end+2;
          if(buffer.length<p+length+2)return;
          args.push(buffer.toString('utf8',p,p+length));p+=length+2;
        }
        buffer=buffer.subarray(p);
        const [command,key,value]=args,cmd=command.toUpperCase();
        const push=()=>socket.resp3?'>3\r\n':'*3\r\n';
        if(cmd==='HELLO'){socket.resp3=key==='3';socket.write(socket.resp3?'%3\r\n+server\r\n+redis\r\n+version\r\n+7.4.0\r\n+proto\r\n:3\r\n':'+OK\r\n');}
        else if(cmd==='GET')socket.write(bulk(values.get(key)));
        else if(cmd==='SET'){values.set(key,value);socket.write('+OK\r\n');}
        else if(cmd==='INCR'){const n=Number(values.get(key)||0)+1;values.set(key,String(n));socket.write(':'+n+'\r\n');}
        else if(cmd==='SUBSCRIBE'){
          stats.subscriptions++;socket.channels.add(key);socket.write(push()+bulk('subscribe')+bulk(key)+':1\r\n');
        }else if(cmd==='PUBLISH'){
          let n=0;for(const peer of sockets)if(peer.channels.has(key)){
            peer.write((peer.resp3?'>3\r\n':'*3\r\n')+bulk('message')+bulk(key)+bulk(value));n++;
          }
          socket.write(':'+n+'\r\n');
        }else if(cmd==='PING')socket.write('+PONG\r\n');
        else if(cmd==='QUIT'){socket.end('+OK\r\n');return;}
        else socket.write('+OK\r\n'); // CLIENT SETINFO
      }
    });
  });
  return {server,sockets,stats};
}
async function waitFor(testCondition){
  const until=Date.now()+10000;
  while(!testCondition()){if(Date.now()>until)throw Error('Délai Redis dépassé.');await delay(25);}
}
test('cache, invalidation, publication et reconnexion via RESP local',{timeout:20000},async()=>{
  const {server,sockets,stats}=fixture();let peer,observer;
  server.listen(0,'127.0.0.1');await once(server,'listening');
  process.env.REDIS_URL='redis://127.0.0.1:'+server.address().port;
  try{
    await connectRedis();await waitFor(redisReady);
    let loads=0;const load=async()=>({status:200,body:++loads});
    assert.equal((await cached('test',load)).body,1);
    assert.equal((await cached('test',load)).body,1);
    await invalidateCache();assert.equal((await cached('test',load)).body,2);
    observer=createClient({url:process.env.REDIS_URL});observer.on('error',()=>{});await observer.connect();
    let outbound;const messages=[];await observer.subscribe('emmaus:publications',raw=>{outbound=JSON.parse(raw);messages.push(outbound.data);});
    announce('event','example');await waitFor(()=>outbound?.data.id==='example');
    publishStateUpdate('/api/pages/about.hero');
    await waitFor(()=>messages.some(message=>message.type==='content' && message.id==='pages'));
    assert.ok(messages.some(message=>message.type==='state' && message.id==='pages'));
    peer=createClient({url:process.env.REDIS_URL});peer.on('error',()=>{});await peer.connect();
    let inbound;const receive=data=>{if(data.id==='remote')inbound=data;};
    liveEvents.on('publication',receive);
    try{
      await peer.publish('emmaus:publications',JSON.stringify({instance:'other',data:{type:'content',id:'remote'}}));
      await waitFor(()=>inbound?.type==='content');
    }finally{liveEvents.off('publication',receive);}
    await observer.quit();observer=undefined;await peer.quit();peer=undefined;
    const previousSubscriptions=stats.subscriptions;
    for(const socket of sockets)socket.destroy();
    await waitFor(()=>stats.subscriptions>previousSubscriptions && redisReady());
    assert.equal((await cached('test',load)).body,2);
  }finally{
    if(observer?.isOpen)observer.destroy();if(peer?.isOpen)peer.destroy();
    await closeRedis();
    for(const socket of sockets)socket.destroy();
    await new Promise(resolve=>server.close(resolve));
    process.env.REDIS_URL='';
  }
});
