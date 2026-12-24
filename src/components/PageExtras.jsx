import { useTranslation } from '../hooks/useTranslation';
import PageActions from './PageActions';
// Ces blocs disposent déjà de leur propre section sur la page.
const sections=new Set(['home.hero','home.pastor','home.cta','about.hero','about.history',
  'about.vision','about.mission','about.pastor','about.goals','about.face-to-face','footer.about',
  'programs.hero','programs.cta','communities.hero','communities.intro','communities.cta','events.hero',
  'gallery.hero','videos.hero','videos.subscribe','contact.hero','contact.info','contact.map']);
export default function PageExtras({page,dark=false}){
 const {blocks}=useTranslation();const relevant=Object.values(blocks).filter(b=>b.page===page);
 const extra=relevant.filter(b=>!sections.has(b.key) && !(page==='about' && b.key.startsWith('about.values.')) && page!=='legal');
 const files=relevant.flatMap(b=>(b.attachments || []).map(a=>({...a,key:b.key+':'+a.url})));
 const safe=u=>typeof u==='string' && /^https?:\/\//i.test(u);
 if(!extra.length && !files.length)return null;
 return <section className="max-w-5xl mx-auto px-5 py-8 space-y-6">
 {extra.map(b=><article key={b.key} className={(dark?'bg-white/10':'bg-white')+' p-4 rounded space-y-3'}><h2 className="text-xl font-bold">{b.title}</h2>{b.image && <img src={b.image} alt={b.imageAlt || ''} className="max-h-80 object-contain"/>}<p>{b.subtitle}</p><p className="whitespace-pre-wrap">{b.content}</p><p>{b.content2}</p><p>{b.content3}</p>{(b.items || []).map((i,n)=><div key={n}>{i.image && <img src={i.image} alt="" className="max-h-64 object-contain"/>}<p><strong>{i.title}</strong> {i.text}</p></div>)}<PageActions block={b} dark={dark}/></article>)}
 {files.filter(f=>safe(f.url)).map(f=><a className="block underline" key={f.key} href={f.url} target="_blank" rel="noopener noreferrer">{f.label || f.url}</a>)}
 </section>;
}

