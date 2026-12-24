import { useTranslation } from '../hooks/useTranslation';
export default function PageExtras({page}){
 const {blocks}=useTranslation();const relevant=Object.values(blocks).filter(b=>b.page===page);
 const extra=relevant.filter(b=>b.key.startsWith(page+'.extra.'));
 const files=relevant.flatMap(b=>(b.attachments || []).map(a=>({...a,key:b.key+':'+a.url})));
 const safe=u=>typeof u==='string' && /^https?:\/\//i.test(u);
 if(!extra.length && !files.length)return null;
 return <section className="max-w-5xl mx-auto px-5 py-8 space-y-6">
 {extra.map(b=><article key={b.key} className="bg-white p-4 rounded"><h2 className="text-xl font-bold">{b.title}</h2>{b.image && <img src={b.image} alt={b.imageAlt || ''} className="max-h-80 object-contain"/>}<p className="whitespace-pre-wrap">{b.content}</p><p>{b.content2}</p><p>{b.content3}</p>{(b.items || []).map((i,n)=><p key={n}><strong>{i.title}</strong> {i.text}</p>)}</article>)}
 {files.filter(f=>safe(f.url)).map(f=><a className="block underline" key={f.key} href={f.url} target="_blank" rel="noopener noreferrer">{f.label || f.url}</a>)}
 </section>;
}

