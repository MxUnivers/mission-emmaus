import { useEffect, useState } from 'react';
import Modal from '../../../components/Modal';
import { useConfirm } from '../../../components/ConfirmationProvider';
import LanguageTabs from '../../../components/LanguageTabs';
import { apiFetch } from '../../../lib/api';
import OptionalImageField, { useImageDrafts } from '../../../components/OptionalImageField';
import { useAdminResourceUpdates } from '../../../hooks/useAdminResourceUpdates';

const languages = ['fr', 'en', 'de', 'zh', 'es', 'it', 'pt'];
const localizedFields = [['title', 'Titre'], ['description', 'Description'], ['day', 'Jour'], ['location', 'Lieu']];
const empty = () => ({ title: {}, description: {}, day: {}, location: {}, startTime: '', endTime: '', category: 'culte', image: '', imageCredit: '', imageSource: '', isPublished: false, order: 0, appointmentEnabled: false, appointmentDuration: 30 });
const webUrl = value => /^https?:\/\//i.test(value || '') ? value : '';

export default function AdminPrograms() {
  const confirmAction = useConfirm();
  const images=useImageDrafts();
  const [rows, setRows] = useState([]), [page, setPage] = useState(1), [pages, setPages] = useState(1);
  const [form, setForm] = useState(null), [lang, setLang] = useState('fr');
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [revision, setRevision] = useState(0);
  const [newCredit,setNewCredit]=useState({credit:'',source:''});
  useAdminResourceUpdates('programs', () => setRevision(v => v + 1));
  useEffect(() => {
    let live = true;
    apiFetch('/api/programs?limit=30&page=' + page, { lang: 'raw' }).then(r => {
      if (live) { setRows(r.data || []); setPages(r.pagination?.pages || 1); }
    }).catch(e => { if (live) setMessage(e.message); });
    return () => { live = false; };
  }, [page, revision]);

  function edit(row) { images.clear();setNewCredit({credit:'',source:''});setForm(row ? { ...empty(), ...row } : empty()); setLang('fr'); setMessage(''); }
  function change(key, value) { setForm(f => ({ ...f, [key]: value })); }
  function translate(key, value) { setForm(f => ({ ...f, [key]: { ...f[key], [lang]: value } })); }
  async function save(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      const body = {...Object.fromEntries(Object.keys(empty()).map(k => [k, form[k]])),...await images.resolve()};
      if(images.files.image){body.imageCredit=newCredit.credit;body.imageSource=newCredit.source;}
      await apiFetch('/api/programs' + (form._id ? '/' + form._id : ''), { method: form._id ? 'PUT' : 'POST', body });
      images.clear();setForm(null); setMessage('Programme enregistré.'); setRevision(v => v + 1);
    } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  async function archive(row) {
    if (!await confirmAction({message:'Archiver ce programme ?', image:row.image, label:'Archiver'})) return;
    setBusy(true); setMessage('');
    try {
      await apiFetch('/api/programs/' + row._id, { method: 'DELETE' });
      setMessage('Programme archivé.'); setRevision(v => v + 1);
    } catch (e) { setMessage(e.message); } finally { setBusy(false); }
  }
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold">Gestion des programmes</h1>
    {message && <p role="status">{message}</p>}
    <button className="bg-amber-500 px-4 py-2 rounded" onClick={() => edit(null)}>+ Ajouter un programme</button>
    {rows.map(row => <div key={row._id} className="bg-white border rounded p-4 flex flex-wrap items-center gap-3">
      {webUrl(row.image) && <img className="w-20 h-16 object-cover rounded" src={row.image} alt="" />}
      <span className="flex-1">{row.title?.fr || 'Sans titre'} {row.isPublished ? '· publié' : '· brouillon'}</span>
      <button className="border px-3 py-1 rounded" onClick={() => edit(row)}>Modifier</button>
      <button className="border px-3 py-1 rounded" disabled={busy} onClick={() => archive(row)}>Archiver</button>
    </div>)}
    <div className="flex gap-3"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Précédent</button>{page}/{pages}<button disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Suivant</button></div>
    {form && <Modal title="Programme" onClose={() => {if(!busy){images.clear();setForm(null);}}}><form className="space-y-3" onSubmit={save}>
      <LanguageTabs codes={languages} value={lang} onChange={setLang}/>
      {localizedFields.map(([key, label]) => <label key={key} className="block">{label} ({lang})
        {key === 'description' ? <textarea className="border w-full p-2" value={form[key]?.[lang] || ''} onChange={e => translate(key, e.target.value)} />
          : <input className="border w-full p-2" required={key === 'title' && lang === 'fr'} value={form[key]?.[lang] || ''} onChange={e => translate(key, e.target.value)} />}
      </label>)}
      <div className="grid grid-cols-2 gap-3">{[['startTime','Début'],['endTime','Fin']].map(([key,label]) => <label key={key}>{label}<input type="time" className="border w-full p-2" value={form[key] || ''} onChange={e => change(key, e.target.value)} /></label>)}</div>
      <label className="block">Catégorie<select className="border w-full p-2" value={form.category} onChange={e => change('category', e.target.value)}>
        {[...new Set(['culte','etude','priere','chorale','evangelisation',form.category].filter(Boolean))].map(c => <option key={c}>{c}</option>)}
      </select></label>
      <OptionalImageField value={form.image || ''} file={images.files.image} disabled={busy}
        onChange={v=>setForm(f=>({...f,image:v,imageCredit:'',imageSource:''}))} onFile={f=>images.select('image',f)}
        onFileSelected={()=>setNewCredit({credit:'',source:''})}/>
      <label className="block">Crédit de l’image<input className="border w-full p-2" value={images.files.image?newCredit.credit:form.imageCredit || ''}
        onChange={e=>images.files.image?setNewCredit(c=>({...c,credit:e.target.value})):change('imageCredit',e.target.value)} /></label>
      <label className="block">Lien de la source<input type="url" className="border w-full p-2" value={images.files.image?newCredit.source:form.imageSource || ''}
        onChange={e=>images.files.image?setNewCredit(c=>({...c,source:e.target.value})):change('imageSource',e.target.value)} /></label>
      <label className="block"><input type="checkbox" checked={Boolean(form.isPublished)} onChange={e => change('isPublished', e.target.checked)} /> Publié</label>
      <label className="block"><input type="checkbox" checked={Boolean(form.appointmentEnabled)} onChange={e => change('appointmentEnabled', e.target.checked)} /> Rendez-vous activés</label>
      {form.appointmentEnabled && <label className="block">Durée en minutes<input type="number" min="5" max="240" className="border p-2" value={form.appointmentDuration} onChange={e => change('appointmentDuration', Number(e.target.value))} /></label>}
      <label className="block">Ordre<input type="number" className="border p-2" value={form.order || 0} onChange={e => change('order', Number(e.target.value))} /></label>
      {message && <p role="status">{message}</p>}
      <div className="flex gap-3"><button disabled={busy} className="bg-amber-500 px-4 py-2">Enregistrer</button><button type="button" disabled={busy} onClick={() => {images.clear();setForm(null);}}>Annuler</button></div>
    </form></Modal>}
  </section>;
}
