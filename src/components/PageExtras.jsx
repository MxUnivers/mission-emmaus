import { useTranslation } from '../hooks/useTranslation';
import { Link } from 'react-router-dom';
// Ces blocs disposent déjà de leur propre section sur la page.
const sections=new Set(['home.hero','home.pastor','home.cta','about.hero','about.history',
  'about.vision','about.mission','about.pastor','about.goals','footer.about',
  'programs.hero','programs.cta','communities.hero','communities.intro','events.hero',
  'gallery.hero','gallery.intro','videos.hero','videos.subscribe','contact.hero','contact.info','contact.map']);
function ContentAction({label,url}){
 if(!label || !url)return null;
 const style='inline-block underline text-amber-700';
 if(/^\/(?!\/)/.test(url))return <Link className={style} to={url}>{label}</Link>;
 if(/^https?:\/\//i.test(url))return <a className={style} href={url} target="_blank" rel="noopener noreferrer">{label}</a>;
 return null;
}
export default function PageExtras({page}){
 const {blocks}=useTranslation();const relevant=Object.values(blocks).filter(b=>b.page===page);
 const extra=relevant.filter(b=>!sections.has(b.key) && !(page==='about' && b.key.startsWith('about.values.')) && page!=='legal');
 const files=relevant.flatMap(b=>(b.attachments || []).map(a=>({...a,key:b.key+':'+a.url})));
 const safe=u=>typeof u==='string' && /^https?:\/\//i.test(u);
 if(!extra.length && !files.length)return null;
 return <section className="max-w-5xl mx-auto px-5 py-8 space-y-6">
 {extra.map(b=><article key={b.key} className="bg-white p-4 rounded space-y-3"><h2 className="text-xl font-bold">{b.title}</h2>{b.image && <img src={b.image} alt={b.imageAlt || ''} className="max-h-80 object-contain"/>}<p>{b.subtitle}</p><p className="whitespace-pre-wrap">{b.content}</p><p>{b.content2}</p><p>{b.content3}</p>{(b.items || []).map((i,n)=><p key={n}><strong>{i.title}</strong> {i.text}</p>)}<ContentAction label={b.ctaLabel} url={b.ctaLink}/> <ContentAction label={b.ctaLabel2} url={b.ctaLink2}/></article>)}
 {files.filter(f=>safe(f.url)).map(f=><a className="block underline" key={f.key} href={f.url} target="_blank" rel="noopener noreferrer">{f.label || f.url}</a>)}
 </section>;
}

