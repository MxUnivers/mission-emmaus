# Brancher le frontend sur l'API (migration Supabase → Mongoose)

## 1. Config

`.env` du frontend :
```
VITE_API_URL=http://localhost:5000
```

## 2. Copier les fichiers

- `frontend-integration/api.js` → `mission-emmaus-web/src/lib/api.js`
- `frontend-integration/useApiTranslation.jsx` → `mission-emmaus-web/src/hooks/useTranslation.jsx`
  (même API `{ lang, t, changeLang, locale }`, aucune page ne change —
  sauf que `t()` vient de `GET /api/translations?lang=xx` au lieu du fichier local).
- `frontend-integration/AdminSettings.jsx` → `mission-emmaus-web/src/pages/admin/settings/page.jsx`
  (remplace la version Supabase ; inclut **tous** les réseaux dont Twitter qui manquait,
  avec indicateur « en ligne », prévisualisation photo pasteur et champs traduisibles par langue)

## 3. Remplacer les appels Supabase (exemples)

| Avant (Supabase) | Après (API) |
|---|---|
| `useSupabaseData('events', { limit: 3 })` | `useApiData('events', { lang, limit: 3 })` |
| filtre client à venir/passés (`new Date(e.date) >= now`) | `useApiData('events', { lang, upcoming: 'true', limit: 3 })` (accueil : à venir) ou `past: 'true'` — triés côté serveur |
| `supabase.from('events').select('*')` | `fetchCollection('events', { lang: 'raw' })` |
| `supabase.from('events').insert(payload)` | `createOne('events', payload)` |
| `supabase.from('events').update(p).eq('id', id)` | `updateOne('events', id, p)` |
| `supabase.from('events').delete().eq('id', id)` | `deleteOne('events', id)` |
| `supabase.auth.signInWithPassword` | `login(email, password)` + `setToken(token)` |
| `supabase.from('contact_messages').insert(...)` | `sendMessage(...)` (public, sans token) |
| `supabase.from('site_settings')...` | `apiFetch('/api/settings', { lang })` / `apiFetch('/api/settings', { method: 'PUT', body })` |
| `supabase.from('testimonials')... reorder` | `apiFetch('/api/testimonials/reorder', { method: 'POST', body: { orderedIds } })` |

## 4. Correspondances de champs

L'API renvoie en `camelCase` comme les mocks (`startTime`, `coverImage`, `videoUrl`…),
donc `lib/mapDbData.js` devient inutile. Avec `?lang=fr`, les champs 🌍 arrivent
déjà en strings : `event.title` = `"Conférence..."`, pas `{ fr, en }`.
Avec `?lang=raw` (pages admin), on reçoit l'objet complet à éditer par langue.

## 5. Pages admin : formulaires multilingues

Pour chaque champ 🌍, affichez 7 onglets/inputs (fr, en, de, zh, es, it, pt).
Exemple minimal pour un titre :

```jsx
const [form, setForm] = useState({ title: { fr: '', en: '', de: '', zh: '', es: '', it: '', pt: '' } });
const setTr = (field, lang, v) => setForm(f => ({ ...f, [field]: { ...f[field], [lang]: v } }));
// puis createOne('events', form) — l'API accepte aussi une string simple.
```

## 6. Contenus de pages (admin de TOUTES les pages)

```
GET /api/pages?page=about&lang=fr     # blocs histoire/vision/mission/pasteur/goals/valeurs
PUT /api/pages/about.history          # upsert : { title: {fr,en...}, content: {...}, image }
GET /api/pages/home.hero?lang=en
```
Clés seedées : `home.hero`, `home.pastor`, `home.cta`, `about.history`, `about.vision`,
`about.mission`, `about.pastor`, `about.goals`, `about.values.<love|word|community|service|mission|excellence>`,
`contact.info`, `footer.about`, `programs.cta`, `communities.intro`, `videos.subscribe`, `gallery.intro`.
Créez-en de nouvelles librement (ex `events.intro`) : le PUT les crée (upsert).
