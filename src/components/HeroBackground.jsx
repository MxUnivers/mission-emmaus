import { useState } from 'react';

export default function HeroBackground({src,alt=''}){
  const [failed,setFailed]=useState('');
  return <div className="absolute inset-0 overflow-hidden bg-gradient-to-br from-[#183c32] via-[#315c49] to-[#886c37]">
    {src && failed!==src && <img src={src} alt={alt} onError={()=>setFailed(src)}
      className="absolute inset-0 h-full w-full object-cover"/>}
  </div>;
}
