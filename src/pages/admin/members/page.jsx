import { useEffect, useMemo, useState } from 'react';
import { dataClient } from '../../../lib/dataClient';
import { siteSettings } from '../../../config/settings';
import Toast from '../../../components/base/Toast';
import { useToast } from '../../../hooks/useToast';

const PAGE_SIZE = 12;

export default function AdminMembers() {
  const { toast, showToast } = useToast();
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [subject, setSubject] = useState('Actualités de la communauté');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const loadMembers = async () => {
    setLoading(true);
    try {
      const { data, error } = await dataClient
        .from('profiles')
        .select('id, first_name, last_name, email, phone, country, created_at, role')
        .eq('role', 'user')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setMembers(data || []);
    } catch (error) {
      showToast('error', 'Impossible de charger les membres. Vérifiez les droits de la table profils.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadMembers(); }, []);

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return members.filter((member) => !query || [member.first_name, member.last_name, member.email, member.country].filter(Boolean).join(' ').toLowerCase().includes(query));
  }, [members, search]);

  const pages = Math.max(1, Math.ceil(filteredMembers.length / PAGE_SIZE));
  const visibleMembers = filteredMembers.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const toggle = (id) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  const sendMessage = async (event) => {
    event.preventDefault();
    setSending(true);
    try {
      const { error } = await dataClient.functions.invoke('send-member-email', { body: { memberIds: selected, subject, html: message } });
      if (error) throw error;
      showToast('success', `Message envoyé à ${selected.length} membre(s).`);
      setComposerOpen(false);
      setSelected([]);
      setMessage('');
    } catch (error) {
      showToast('error', 'Le service d’envoi n’est pas encore configuré. Le brouillon reste disponible.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <Toast toast={toast} />
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-amber-600 font-semibold mb-2">Communauté</p>
          <h1 className="text-2xl font-bold" style={{ fontFamily: 'Playfair Display, serif', color: siteSettings.colors.text }}>Membres inscrits</h1>
          <p className="text-sm mt-1" style={{ color: siteSettings.colors.textLight }}>Suivez les personnes qui souhaitent recevoir les actualités.</p>
        </div>
        <button disabled={!selected.length} onClick={() => setComposerOpen(true)} className="px-4 py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-40" style={{ backgroundColor: siteSettings.colors.secondary }}>
          <i className="ri-mail-send-line mr-2" />Écrire aux sélectionnés ({selected.length})
        </button>
      </div>

      <div className="bg-white border border-gray-100 rounded-xl p-4 mb-5 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Rechercher un membre" className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-amber-200" />
        </div>
        <span className="text-sm text-gray-500">{filteredMembers.length} membre(s)</span>
      </div>

      <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
        {loading ? <div className="p-8 text-sm text-gray-500">Chargement des membres…</div> : visibleMembers.length === 0 ? <div className="p-8 text-sm text-gray-500">Aucun membre trouvé.</div> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FAF8F5] text-left text-xs uppercase tracking-wide text-gray-500">
                <tr><th className="p-4 w-10" /><th className="p-4">Membre</th><th className="p-4">Pays</th><th className="p-4">Téléphone</th><th className="p-4">Inscrit le</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-gray-50">
                    <td className="p-4"><input type="checkbox" checked={selected.includes(member.id)} onChange={() => toggle(member.id)} className="accent-amber-500" /></td>
                    <td className="p-4"><div className="font-semibold text-gray-800">{[member.first_name, member.last_name].filter(Boolean).join(' ') || 'Membre'}</div><div className="text-xs text-gray-500">{member.email || 'E-mail privé'}</div></td>
                    <td className="p-4 text-gray-600">{member.country || '—'}</td>
                    <td className="p-4 text-gray-600">{member.phone || '—'}</td>
                    <td className="p-4 text-gray-500">{member.created_at ? new Date(member.created_at).toLocaleDateString('fr-FR') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between p-4 border-t border-gray-100 text-sm">
          <span className="text-gray-500">Page {page} / {pages}</span>
          <div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="px-3 py-1.5 rounded border disabled:opacity-40">Précédent</button><button disabled={page >= pages} onClick={() => setPage((value) => value + 1)} className="px-3 py-1.5 rounded border disabled:opacity-40">Suivant</button></div>
        </div>
      </div>

      {composerOpen && <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"><div className="w-full max-w-xl bg-white rounded-2xl p-6"><div className="flex items-center justify-between mb-5"><h2 className="text-lg font-bold text-gray-900">Message aux membres</h2><button onClick={() => setComposerOpen(false)} className="text-gray-500"><i className="ri-close-line text-xl" /></button></div><form onSubmit={sendMessage} className="space-y-4"><p className="text-sm text-gray-500">Destinataires : {selected.length} membre(s). Les adresses ne sont jamais affichées publiquement.</p><input value={subject} onChange={(event) => setSubject(event.target.value)} required placeholder="Objet" className="w-full px-3 py-2.5 border rounded-lg" /><textarea value={message} onChange={(event) => setMessage(event.target.value)} required rows={7} placeholder="Votre message…" className="w-full px-3 py-2.5 border rounded-lg resize-none" /><div className="flex justify-end gap-2"><button type="button" onClick={() => setComposerOpen(false)} className="px-4 py-2 rounded-lg border">Annuler</button><button disabled={sending} className="px-4 py-2 rounded-lg text-white" style={{ backgroundColor: siteSettings.colors.secondary }}>{sending ? 'Envoi…' : 'Envoyer'}</button></div></form></div></div>}
    </div>
  );
}
