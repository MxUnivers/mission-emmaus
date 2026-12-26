import { Link } from 'react-router-dom';

export function actionTarget(value){
  if(typeof value!=='string' || /[\\\u0000-\u001f]/.test(value))return null;
  if(/^\/(?!\/)/.test(value))return {internal:true,url:value};
  try{
    const url=new URL(value);
    if(['https:','http:'].includes(url.protocol))return {internal:false,url:url.href};
  }catch{}
  return null;
}

export default function PageActions({block,fallback=[],dark=false}){
  const defaults=block?.customActions?[]:fallback;
  const actions=[
    [block?.ctaLabel || defaults[0]?.label,block?.ctaLink || defaults[0]?.url],
    [block?.ctaLabel2 || defaults[1]?.label,block?.ctaLink2 || defaults[1]?.url]
  ].flatMap(([label,url])=>{const link=actionTarget(url);return label && link?[{label,...link}]:[];});
  if(!actions.length)return null;
  return <div className="mt-5 flex flex-wrap gap-3 justify-center">
    {actions.map(({label,url,internal},i)=>{
      const className='inline-block rounded-full px-5 py-2.5 font-medium text-sm '+(
        i===0?'bg-amber-500 text-white hover:bg-amber-600':
          dark?'border border-white/60 text-white hover:bg-white/10':'border border-amber-600 text-amber-700 hover:bg-amber-50');
      return internal?<Link key={i} to={url} className={className}>{label}</Link>:
        <a key={i} href={url} target="_blank" rel="noopener noreferrer" className={className}>{label}</a>;
    })}
  </div>;
}
