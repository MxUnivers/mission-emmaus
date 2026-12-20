/**
 * AdminSettings — à copier dans mission-emmaus-web/src/pages/admin/settings/page.jsx
 * (remplace la version Supabase). TOUT est gérable depuis l'interface :
 * identité, couleurs, contact, RÉSEAUX SOCIAUX (facebook, instagram, youtube,
 * twitter + whatsapp), pasteur, vision/mission — via PUT /api/settings.
 *
 * - Lecture : GET /api/settings?lang=raw (objets { fr, en... } éditables)
 * - Vide = masqué côté public (le footer n'affiche que les liens renseignés)
 * - 'facebook.com/x' -> normalisé en 'https://facebook.com/x' par l'API
 */
import { useState, useEffect } from 'react';
import { apiFetch } from '../../../lib/api.js';

const LANGS = ['fr', 'en', 'de', 'zh', 'es', 'it', 'pt'];

const SOCIALS = [
  { key: 'facebook', label: 'Facebook', icon: 'ri-facebook-fill', placeholder: 'https://facebook.com/emmaus' },
  { key: 'instagram', label: 'Instagram', icon: 'ri-instagram-line', placeholder: 'https://instagram.com/emmaus' },
  { key: 'youtube', label: 'YouTube', icon: 'ri-youtube-fill', placeholder: 'https://youtube.com/@emmaus' },
  { key: 'twitter', label: 'Twitter / X', icon: 'ri-twitter-x-line', placeholder: 'https://twitter.com/emmaus' },
];

/** Champ traduisible { fr, en, ... } avec onglets par langue. */
function LocalizedInput({ label, value, onChange, textarea = false }) {
  const [lang, setLang] = useState('fr');
  const v = typeof value === 'string' ? { fr: value } : value || {};
  const Cmp = textarea ? 'textarea' : 'input';
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      <div className="flex gap-1 mb-2 flex-wrap">
        {LANGS.map((l) => (
          <button
            key={l} type="button" onClick={() => setLang(l)}
            className={`px-2 py-1 rounded text-xs font-medium ${lang === l ? 'bg-amber-500 text-white' : 'bg-gray-100 text-gray-600'}`}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>
      <Cmp
        value={v[lang] || ''}
        onChange={(e) => onChange({ ...v, [lang]: e.target.value })}
        rows={textarea ? 2 : undefined}
        className="w-full px-3 py-2 rounded-md border text-sm outline-none focus:ring-2 focus:ring-amber-200"
        style={{ borderColor: '#E5E7EB' }}
      />
    </div>
  );
}

function Text({ label, value, onChange, type = 'text', placeholder = '' }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1">{label}</label>
      <input
        type={type} value={value || ''} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-md border text-sm outline-none focus:ring-2 focus:ring-amber-200"
        style={{ borderColor: '#E5E7EB' }}
      />
    </div>
  );
}

export default function AdminSettings() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    apiFetch('/api/settings?lang=raw')
      .then(setSettings)
      .catch((e) => setMsg({ type: 'error', text: e.message }))
      .finally(() => setLoading(false));
  }, []);

  const set = (patch) => setSettings((s) => ({ ...s, ...patch }));
  const setNested = (obj, patch) => setSettings((s) => ({ ...s, [obj]: { ...(s[obj] || {}), ...patch } }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const updated = await apiFetch('/api/settings', { method: 'PUT', body: settings });
      setSettings(updated);
      setMsg({ type: 'success', text: 'Paramètres enregistrés.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm">Chargement...</p>;
  if (!settings) return null;
  const social = settings.social || {};

  return (
    <div>
      <h1 className="text-xl font-bold mb-4" style={{ fontFamily: 'Playfair Display, serif' }}>
        Paramètres du site
      </h1>
      {msg && (
        <div className={`mb-4 p-3 rounded-md text-sm border ${msg.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
          {msg.text}
        </div>
      )}
      <form onSubmit={save} className="space-y-6 max-w-2xl">
        {/* Identité */}
        <section className="space-y-3">
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-500">Identité</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Text label="Nom du site" value={settings.siteName} onChange={(v) => set({ siteName: v })} />
            <Text label="Logo (URL)" value={settings.logo} onChange={(v) => set({ logo: v })} placeholder="https://..." />
          </div>
          <LocalizedInput label="Slogan" value={settings.tagline} onChange={(v) => set({ tagline: v })} />
        </section>

        {/* Contact */}
        <section className="space-y-3">
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-500">Contact</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Text label="Téléphone" value={settings.phone} onChange={(v) => set({ phone: v })} />
            <Text label="Email" type="email" value={settings.email} onChange={(v) => set({ email: v })} />
          </div>
          <Text label="Adresse" value={settings.address} onChange={(v) => set({ address: v })} />
        </section>

        {/* Réseaux sociaux */}
        <section className="space-y-3">
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-500">Réseaux sociaux</h2>
          <p className="text-xs text-gray-500">
            Laisser vide pour masquer le réseau sur le site. Le « https:// » est ajouté automatiquement.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SOCIALS.map((s) => (
              <div key={s.key}>
                <label className="block text-sm font-medium mb-1">
                  <i className={`${s.icon} mr-1`}></i>{s.label}
                  {social[s.key] && <span className="ml-2 text-xs text-green-600">● en ligne</span>}
                </label>
                <input
                  type="text" value={social[s.key] || ''} placeholder={s.placeholder}
                  onChange={(e) => setNested('social', { [s.key]: e.target.value })}
                  className="w-full px-3 py-2 rounded-md border text-sm outline-none focus:ring-2 focus:ring-amber-200"
                  style={{ borderColor: '#E5E7EB' }}
                />
              </div>
            ))}
          </div>
          <Text
            label="WhatsApp (numéro — le lien wa.me est construit automatiquement)"
            value={settings.whatsapp} onChange={(v) => set({ whatsapp: v })}
            placeholder="+33 6 12 34 56 78"
          />
        </section>

        {/* Pasteur */}
        <section className="space-y-3">
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-500">Pasteur</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Text label="Nom" value={settings.pastor?.name} onChange={(v) => setNested('pastor', { name: v })} />
            <Text label="Photo (URL)" value={settings.pastor?.photo} onChange={(v) => setNested('pastor', { photo: v })} placeholder="https://..." />
          </div>
          {settings.pastor?.photo && (
            <img src={settings.pastor.photo} alt="Pasteur" className="w-20 h-20 object-cover rounded-full" />
          )}
          <LocalizedInput label="Titre" value={settings.pastor?.title} onChange={(v) => setNested('pastor', { title: v })} />
          <LocalizedInput label="Message pastoral" textarea value={settings.pastor?.message} onChange={(v) => setNested('pastor', { message: v })} />
        </section>

        {/* Vision / Mission / Footer */}
        <section className="space-y-3">
          <h2 className="font-semibold text-sm uppercase tracking-wide text-gray-500">Vision, mission & footer</h2>
          <LocalizedInput label="Vision" textarea value={settings.vision} onChange={(v) => set({ vision: v })} />
          <LocalizedInput label="Mission" textarea value={settings.mission} onChange={(v) => set({ mission: v })} />
          <LocalizedInput label="Texte du footer" value={settings.footerText} onChange={(v) => set({ footerText: v })} />
          <Text label="Copyright" value={settings.copyright} onChange={(v) => set({ copyright: v })} />
        </section>

        <button
          type="submit" disabled={saving}
          className="px-6 py-2.5 rounded-md text-white text-sm font-medium bg-amber-500 hover:bg-amber-600 disabled:opacity-50"
        >
          {saving ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </form>
    </div>
  );
}
