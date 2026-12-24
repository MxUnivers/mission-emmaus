import { createHash } from 'node:crypto';
import { cached } from '../services/redis.js';
// À placer après auth et requireRole. Chaque compte possède son propre espace de cache.
export function privateCache(req,res,next) {
  if(req.method!=='GET' || !req.user) return next();
  res.set('Cache-Control','private, no-store');
  const key=createHash('sha256').update([req.user._id,req.user.role,req.user.tokenVersion || 0,req.lang,req.originalUrl].join(':')).digest('hex');
  const json=res.json.bind(res);
  cached('private:'+key,()=>new Promise(resolve=>{
    res.json=body=>{resolve({body,status:res.statusCode});return res;};
    next();
  }),15).then(({body,status})=>{res.json=json;res.status(status).json(body);}).catch(next);
}
