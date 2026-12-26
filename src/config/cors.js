// Les origines sont des URL complètes, sans chemin ni identifiants.
export function parseCorsOrigins(value) {
  const entries=String(value || '').split(/[,\n]+/).map(s=>s.trim()).filter(Boolean);
  if(!entries.length)throw new Error('Au moins une origine CORS est requise.');
  return [...new Set(entries.map(entry=>{
    let url;
    try{url=new URL(entry);}catch{throw new Error('Origine CORS invalide.');}
    if(!/^https?:\/\/[^/?#]+\/?$/i.test(entry) || !['http:','https:'].includes(url.protocol) ||
      url.hostname.includes('*') || url.username || url.password || url.pathname!=='/' || url.search || url.hash)
      throw new Error('Origine CORS invalide.');
    return url.origin;
  }))];
}

export function restrictCorsOrigins(origins) {
  const allowed=new Set(origins);
  return (req,res,next)=>{
    res.vary('Origin');
    const origin=req.get('Origin');
    if(origin && !allowed.has(origin))return res.status(403).json({message:'Origine non autorisée.'});
    next();
  };
}
