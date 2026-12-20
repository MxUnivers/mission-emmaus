# Mission Emmaüs — Backend API (Express + Mongoose)

Backend qui remplace Supabase. **Tous les contenus sont traduisibles** (`{ fr, en, de, zh, es, it, pt }`)
et **toutes les pages sont administrables** (contenus + textes d'interface).

## Démarrage

```bash
cd mission-emmaus-api
npm install
cp .env.example .env   # puis éditez MONGO_URI, JWT_SECRET...
npm run seed            # crée admin + settings + traductions + pages + mocks
npm run dev             # http://localhost:5000
```

Admin seedé : `admin@emmaus.fr` / `Admin123!` (via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).

## Concept i18n (important)

- En base : chaque champ traduisible est un **objet** `{ fr, en, de, zh, es, it, pt }`.
- À la lecture : `?lang=fr` (défaut `fr`, ou `Accept-Language`) **résout** l'objet en simple string,
  avec fallback `fr → en → première dispo`.
- Pour l'admin : `?lang=raw` retourne l'**objet brut** `{ fr, en, ... }` à éditer.
- À l'écriture : on accepte aussi une simple string (`"titre"` → `{ fr: "titre" }`).

Exemples :
```
GET /api/events?lang=en&limit=3
GET /api/events?lang=raw              # admin : toutes les langues
GET /api/translations?lang=fr         # objet comme l'ancien translations.js
GET /api/translations?lang=raw&flat=true&namespace=nav
GET /api/pages?page=about&lang=de     # blocs de la page À propos en allemand
GET /api/settings?lang=es
```

## Routes

| Méthode | Route | Accès | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | Créer un compte visiteur |
| POST | `/api/auth/login` | public | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | connecté | Profil courant |
| POST | `/api/auth/promote` | admin | `{ userId, role }` |
| GET/PATCH/DELETE | `/api/users` | admin | Gestion utilisateurs + rôles `admin/editor/visitor` |
| GET | `/api/events` `?search=&published=&sort=date` | public | Liste paginée `{ data, pagination }`, tri date croissante (le plus proche d'abord). `?upcoming=true` = à venir, `?past=true` = passés |
| GET/POST/PUT/PATCH/DELETE | `/api/events/:id` | lecture publique, écriture `admin/editor` (delete `admin`) | CRUD événement |
| idem | `/api/programs` `/api/communities` `/api/videos` `/api/testimonials` | idem | CRUD |
| POST | `/api/testimonials/reorder` | admin/editor | `{ orderedIds: [] }` |
| GET | `/api/gallery/folders` | public | Dossiers + `photoCount` |
| GET | `/api/gallery/folders/:id` | public | Dossier + `images` |
| POST/PUT/DELETE | `/api/gallery/folders/:id` | admin/editor | CRUD dossiers |
| GET/POST/PUT/DELETE | `/api/gallery/images?folder=` | lecture publique | Photos |
| POST | `/api/messages` | **public** | Formulaire de contact |
| GET/PUT/DELETE | `/api/messages` | admin/editor | `?status=new&search=` ; répondre `{ status, adminReply }` |
| GET/PUT | `/api/settings` | lecture publique | Singleton paramètres du site |
| GET | `/api/pages?page=about` | public | Blocs de page |
| GET/POST/PUT/DELETE | `/api/pages/:key` | lecture publique (`:key` ex `about.history`) | PUT = **upsert** |
| GET | `/api/translations?lang=fr` | public | Objet imbriqué (remplace `translations.js`) |
| POST/PUT/DELETE | `/api/translations` | admin/editor | Clés UI (`namespace`, `key`, `values`) |
| GET | `/api/dashboard` | admin/editor | Stats + graphiques + récents |
| GET | `/api/health`, `/api/langs` | public | Santé, langues |

Pagination : `?page=1&limit=20` → `{ data, pagination: { total, page, limit, pages } }`.

Auth : header `Authorization: Bearer <token>`.

## Modèles (champs traduisibles marqués 🌍)

- **Event** : 🌍title, 🌍description, 🌍program, 🌍location, image, date, startTime, endTime, category, isPublished
- **Program** : 🌍title, 🌍description, 🌍location, 🌍day, startTime, endTime, category, image, order, isPublished
- **Community** : 🌍name, 🌍description, leader, 🌍day, time, image, order, isPublished
- **GalleryFolder** : 🌍name, 🌍description, coverImage, order, isPublished (+ `photoCount` calculé)
- **GalleryImage** : folder(ref), imageUrl, 🌍caption, order
- **Video** : 🌍title, 🌍description, category, videoUrl, thumbnail, date, isPublished
- **Testimonial** : name, 🌍role, 🌍content, avatar, isActive, sortOrder
- **ContactMessage** : name, email, phone, subject, message, imageUrl, status(`new/replied/archived`), adminReply
- **SiteSettings** (singleton) : siteName, 🌍tagline, logo, colors{…}, phone, email, whatsapp, address, social{…}, serviceTimes, 🌍footerText, copyright, 🌍slogan, pastor{name, 🌍title, 🌍message, photo}, 🌍vision, 🌍mission
- **PageContent** (`key` unique ex `about.history`) : page, section, 🌍title, 🌍subtitle, 🌍content/2/3, image, cta, items[{icon, 🌍title, 🌍text, image}], order, isPublished
- **Translation** (`namespace+key` unique) : values{fr,en,de,zh,es,it,pt}
- **User** : name, email, password(hash), role(`admin/editor/visitor`), isActive

## Médias (photos & vidéos = liens)

Toutes les images sont des **liens URL** (champ string `http...`), jamais des fichiers :
champ `image` (events, programs, communities), `coverImage` (galerie), `imageUrl` (photos),
`avatar` (témoignages), `logo` + `pastor.photo` (settings), `image` (blocs de pages).

**Vidéos = liens YouTube** (`videoUrl`, validé `http(s)` — lien invalide = 400) :
- `thumbnail` **auto-remplie** depuis le lien (`img.youtube.com/...`) à la création comme au PUT,
  sauf si l'admin fournit sa propre miniature ;
- utilitaires `getYouTubeId / youTubeThumbnail / youTubeEmbed` dans `src/utils/media.js`
  (le lecteur frontend utilise l'embed, la vignette ou `thumbnail`).

Scripts : `npm run audit:media` (champs vides/formats), `npm run check-links`
(les 25 liens répondent-ils vraiment ?), `npm run refresh-media` (complète les manquants).

## Réseaux sociaux (gérés depuis l'admin)

`social: { facebook, instagram, youtube, twitter }` + `whatsapp` dans les settings :
- `GET /api/settings` (public) → le footer, la page contact et la page pasteur les affichent ;
- `PUT /api/settings` (admin/éditeur) → `https://` ajouté automatiquement si oublié,
  lien mal formé = 400, WhatsApp validé (le lien `wa.me` est construit par le frontend) ;
- champ **vide = réseau masqué** (le footer n'affiche que les liens renseignés).
- Formulaire admin complet fourni : `frontend-integration/AdminSettings.jsx`
  (identité, contact, réseaux avec pastilles « en ligne », pasteur, vision/mission).

## Brancher le frontend (exemple)

`mission-emmaus-web/src/lib/api.js` et `useApiTranslation.jsx` sont fournis dans
`frontend-integration/` : copiez-les dans le frontend, puis :

```jsx
// Remplace useTranslation (qui lisait translations.js) par l'API :
import { TranslationProvider } from './hooks/useApiTranslation.jsx';
// <TranslationProvider> ... même API { lang, t, changeLang, locale }

// Remplace useSupabaseData('events') par :
import { useApiData } from './lib/api.js';
const { data: events } = useApiData('events', { lang: 'fr', limit: 3 });
```

Voir `frontend-integration/README.md` pour la migration complète page par page.
