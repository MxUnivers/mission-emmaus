import { Router } from 'express';
import { liveEvents } from '../services/live.js';
import { isPublicContentResource } from '../services/stateUpdates.js';

const router = Router();
let connections = 0;

// Le flux ne contient que des noms de ressources à recharger publiquement.
router.get('/stream', (_req, res) => {
  if (connections >= 2000) return res.status(503).json({ message: 'Flux temporairement indisponible.' });
  connections++;
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 5000\nevent: content\ndata: {"resource":"*"}\n\n');
  let closed=false;
  const send = ({ type, id }) => {
    if(res.writableEnded || res.destroyed){cleanup();return;}
    if (type === 'content' && isPublicContentResource(id)) {
      res.write('event: content\ndata: ' + JSON.stringify({ resource: id }) + '\n\n');
    }
  };
  liveEvents.on('publication', send);
  const heartbeat = setInterval(() => {if(!res.writableEnded && !res.destroyed)res.write(': heartbeat\n\n');}, 20000);
  const lifetime = setTimeout(() => {cleanup();res.end();}, 300000);
  heartbeat.unref(); lifetime.unref();
  function cleanup(){
    if(closed)return;
    closed=true;
    clearInterval(heartbeat); clearTimeout(lifetime);
    liveEvents.off('publication', send); connections--;
  }
  res.once('close',cleanup);
  res.once('error',cleanup);
});

export default router;
