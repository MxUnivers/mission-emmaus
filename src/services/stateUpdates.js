import { announce } from './live.js';

// Les messages contiennent uniquement le nom de la liste à actualiser.
const roles = {
  users: ['admin'], newsletter: ['admin', 'support'], messages: ['admin', 'editor', 'support'],
  requests: ['admin', 'support'], comments: ['admin', 'editor', 'support'],
  events: ['admin', 'editor'], videos: ['admin', 'editor'], gallery: ['admin', 'editor'],
  programs: ['admin', 'editor'], communities: ['admin', 'editor'], testimonials: ['admin', 'editor'],
  pages: ['admin', 'editor'], settings: ['admin', 'editor'], translations: ['admin', 'editor'],
};

export function canReceiveState(role, resource) {
  return Object.hasOwn(roles, resource) && (role === 'superadmin' || roles[resource].includes(role));
}

export function stateResource(path) {
  if (/^\/api\/auth\/(register|promote)\/?$/.test(path) ||
      /^\/api\/account\/(me|password|reset|activate)\/?$/.test(path)) return 'users';
  const resource = path.match(/^\/api\/([^/]+)(?:\/|$)/)?.[1];
  if (resource === 'community-registrations' || resource === 'appointments') return 'requests';
  return Object.hasOwn(roles, resource) ? resource : null;
}

export function publishStateUpdate(path) {
  const resource = stateResource(path);
  if (resource) announce('state', resource);
  if (publicResources.has(resource)) announce('content', resource);
  if (/^\/api\/newsletter\/[^/]+\/account\/?$/.test(path)) announce('state', 'users');
}

// Seuls les noms de ressources publiques peuvent être diffusés aux visiteurs.
const publicResources = new Set([
  'events', 'videos', 'gallery', 'programs', 'communities', 'testimonials',
  'pages', 'settings', 'translations'
]);

export function isPublicContentResource(resource) {
  return publicResources.has(resource);
}
