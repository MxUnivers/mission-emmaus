import { useEffect, useState } from 'react';
import Modal from '../../../components/Modal';
import AdminThumbnail from '../../../components/AdminThumbnail';
import VideoPlayer from '../../../components/VideoPlayer';
import LanguageTabs from '../../../components/LanguageTabs';
import { useConfirm } from '../../../components/ConfirmationProvider';
import { apiFetch } from '../../../lib/api';
import { uploadImage } from '../../../lib/imagekit';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';

const definitions = {
  events: { label: 'Événements', fields: ['title*','description*','program*','location*','date:date','startTime','endTime','category','image:image','videoUrl:video','order:number'] },
  communities: { label: 'Communautés', fields: ['name*','description*','day*','leader','time','image:image','registrationEnabled:bool','socialLinks.facebook:optionalUrl','socialLinks.instagram:optionalUrl','socialLinks.youtube:optionalUrl','socialLinks.whatsapp:optionalUrl'] },
  testimonials: { label: 'Témoignages', fields: ['name','role*','content*','avatar:image','sortOrder'] },
  videos: { label: 'Vidéos', fields: ['title*','description*','videoUrl:video','thumbnail:image','category','date:date','order:number'] }
};
const labels = {
  title:'title', description:'description', name:'name', role:'role', content:'content',
  videoUrl:'Lien URL de la vidéo', thumbnail:'Miniature', image:'Image', avatar:'Photo',
  date:'Date', startTime:'Heure de début', endTime:'Heure de fin', category:'Catégorie',
  location:'Lieu', day:'Jour', program:'Programme', leader:'Responsable', time:'Horaire',
  sortOrder:'Ordre', order:'Ordre de priorité', registrationEnabled:'Inscriptions activées'
};
const langs = ['fr','en','de','zh','es','it','pt'];
const validUrl = value => {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
};

export default function AdminCollection({ resource }) {
  const def = definitions[resource];
  const confirmAction = useConfirm();
  const [rows,setRows] = useState([]), [page,setPage] = useState(1), [pages,setPages] = useState(1);
  const [form,setForm] = useState(null), [lang,setLang] = useState('fr');
  const [message,setMessage] = useState(''), [busy,setBusy] = useState(false), [preview,setPreview] = useState(false);

  async function load() {
    const r = await apiFetch('/api/'+resource+'?page='+page+'&limit=15', { lang:'raw' });
    setRows(r.data || []); setPages(r.pagination?.pages || 1);
  }
  useAdminResourceUpdates(resource, () => load().catch(e => setMessage(e.message)));
  useEffect(() => { load().catch(e => setMessage(e.message)); }, [resource,page]);
  function edit(row) {
    setForm(row ? { ...row } : { isPublished:true, isActive:true, appointmentEnabled:false,
      registrationEnabled:false, ...(['events','videos'].includes(resource) ? {order:100} : {}),
      ...(resource === 'videos' ? { date:new Date().toISOString().slice(0,10) } : {}) });
    setLang('fr'); setMessage(''); setPreview(false);
  }
  function set(k,v) {
    setForm(f => {
      if (!k.includes('.')) return { ...f,[k]:v };
      const [a,b] = k.split('.'); return { ...f,[a]:{ ...f[a],[b]:v } };
    });
  }
  function get(k) { return k.split('.').reduce((v,p) => v?.[p],form); }
  async function save(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      if (resource === 'videos' && !validUrl(form.videoUrl)) throw new Error('Saisissez une URL HTTP ou HTTPS valide.');
      const { _id,createdAt,updatedAt,__v,...body } = form;
      await apiFetch('/api/'+resource+(_id ? '/'+_id : ''), { method:_id ? 'PUT' : 'POST',body });
      setForm(null); setMessage('Enregistré.'); await load();
    } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  async function remove(row) {
    if (!await confirmAction({message:'Archiver cet élément ?', image:row.image || row.thumbnail || row.avatar, label:'Archiver'})) return;
    try { await apiFetch('/api/'+resource+'/'+row._id, { method:'DELETE' }); await load(); setMessage('Élément archivé.'); }
    catch (e) { setMessage(e.message); }
  }
  async function upload(k,file) {
    if (!file) return;
    setBusy(true); setMessage('');
    try { set(k,await uploadImage(file)); } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{def.label}</h1>
      <button type="button" onClick={() => edit(null)} className="rounded-lg bg-amber-500 px-4 py-2 font-medium">Ajouter</button>
    </div>
    {message && !form && <p role="status">{message}</p>}
    {!rows.length && <p className="rounded-lg border bg-white p-4 text-slate-600">Aucun élément à afficher.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(row => {
        const name = row.title?.fr || row.name?.fr || row.name || 'Sans titre';
        const image = row.image || row.thumbnail || row.avatar;
        return <article key={row._id} className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <AdminThumbnail src={image} className="h-36 w-full rounded-none" />
          <div className="space-y-3 p-4">
            <h2 className="font-semibold">{name}</h2>
            <p className="text-sm text-slate-600">{row.isPublished === false ? 'Brouillon' : resource === 'testimonials' ? '' : 'Publié'}</p>
            {['events','videos'].includes(resource) && <p className="text-sm text-slate-600">Priorité {row.order ?? 100}</p>}
            <div className="flex flex-wrap gap-3">
              <button type="button" className="rounded border px-3 py-1.5" onClick={() => edit(row)}>Modifier</button>
              <button type="button" className="rounded border px-3 py-1.5 text-red-700" onClick={() => remove(row)}>Archiver</button>
            </div>
          </div>
        </article>;
      })}
    </div>
    <div className="flex items-center gap-3">
      <button disabled={page<=1} onClick={() => setPage(p=>p-1)}>Précédent</button>
      <span>{page}/{pages}</span>
      <button disabled={page>=pages} onClick={() => setPage(p=>p+1)}>Suivant</button>
    </div>
    {form && <Modal title={def.label} onClose={() => setForm(null)}>
      <form onSubmit={save} className="space-y-4">
        <LanguageTabs codes={langs} value={lang} onChange={setLang}/>
        {def.fields.map(spec => {
          const [raw,type] = spec.split(':'); const localized = raw.endsWith('*'); const k = localized ? raw.slice(0,-1) : raw;
          if (localized) return <label key={k} className="block">{labels[k] || k} ({lang})
            <textarea className="mt-1 w-full rounded border p-2" required={lang==='fr' && ['title','name'].includes(k)}
              value={typeof form[k]==='object' ? form[k]?.[lang] || '' : ''}
              onChange={e => set(k,{ ...(typeof form[k]==='object' ? form[k] : {}),[lang]:e.target.value })} />
          </label>;
          if (type==='bool') return <label key={k} className="block"><input type="checkbox" checked={Boolean(form[k])} onChange={e=>set(k,e.target.checked)} /> {labels[k] || k}</label>;
          return <div key={k} className="space-y-2">
            <label className="block">{labels[k] || k}
              <input className="mt-1 w-full rounded border p-2" type={type==='date'?'date':type==='number'?'number':['optionalUrl','video'].includes(type)?'url':'text'}
                min={type==='number'?0:undefined} max={type==='number'?9999:undefined}
                required={type==='date' || type==='number' || (type==='video' && resource==='videos')} value={type==='date' ? (get(k)||'').slice(0,10) : get(k) ?? ''}
                onChange={e => { set(k,type==='number'?Number(e.target.value):e.target.value); if(type==='video') setPreview(false); }} />
              {type==='number' && <span className="block text-xs text-slate-600">Les nombres les plus petits apparaissent en premier.</span>}
            </label>
            {type==='image' && <>
              <label className="block text-sm">Téléverser une image
                <input className="block" type="file" accept="image/*" disabled={busy} onChange={e=>upload(k,e.target.files[0])} />
              </label>
              <AdminThumbnail src={form[k]} alt="Aperçu de l’image" className="h-28 w-full object-contain bg-slate-50" />
            </>}
            {type==='video' && validUrl(form[k]) && <>
              <button type="button" className="rounded border px-3 py-1.5" onClick={()=>setPreview(p=>!p)}>{preview?'Masquer l’aperçu':'Prévisualiser la vidéo'}</button>
              {preview && <div className="aspect-video overflow-hidden rounded bg-black"><VideoPlayer src={form[k]} controls width="100%" height="100%" /></div>}
            </>}
          </div>;
        })}
        {resource==='testimonials'
          ? <label><input type="checkbox" checked={form.isActive!==false} onChange={e=>set('isActive',e.target.checked)} /> Actif</label>
          : <label><input type="checkbox" checked={form.isPublished!==false} onChange={e=>set('isPublished',e.target.checked)} /> Publié</label>}
        {message && <p role="alert" className="text-red-700">{message}</p>}
        <div className="flex gap-3">
          <button disabled={busy} className="rounded bg-amber-500 px-4 py-2">Enregistrer</button>
          <button type="button" className="rounded border px-4 py-2" onClick={()=>setForm(null)}>Annuler</button>
        </div>
      </form>
    </Modal>}
  </section>;
}
