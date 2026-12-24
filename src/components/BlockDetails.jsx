// Affiche les champs complémentaires d’un bloc à côté de sa section principale.
export default function BlockDetails({block, omit=[]}) {
  if (!block) return null;
  const has = key => !omit.includes(key) && !!block[key];
  const items = has('items') ? block.items : [];
  if (!['title','subtitle','image','content','content2','content3'].some(has) && !items?.length) return null;
  return <div className="mt-4 space-y-3 text-inherit">
    {has('title') && <h3 className="font-semibold text-lg">{block.title}</h3>}
    {has('subtitle') && <p className="font-medium whitespace-pre-wrap">{block.subtitle}</p>}
    {has('image') && <img src={block.image} alt={block.imageAlt || ''} className="max-h-80 w-full object-contain rounded-lg"/>}
    {['content','content2','content3'].filter(has).map(key=><p key={key} className="whitespace-pre-wrap">{block[key]}</p>)}
    {!!items?.length && <div className="grid gap-3 sm:grid-cols-2">{items.map((item,i)=><div key={i} className="rounded-lg border border-current/20 p-3">
      {item.image && <img src={item.image} alt="" className="max-h-48 w-full object-contain"/>}
      {item.title && <h4 className="font-semibold">{item.title}</h4>}
      {item.text && <p className="whitespace-pre-wrap">{item.text}</p>}
    </div>)}</div>}
  </div>;
}
