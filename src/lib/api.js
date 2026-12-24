export const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
export const getToken = () => localStorage.getItem('emmaus_token') || '';
export function setToken(token) { if (token) localStorage.setItem('emmaus_token', token); else localStorage.removeItem('emmaus_token'); }
export async function apiFetch(path, { method = 'GET', body, lang, anonymous=false } = {}) {
  const url = new URL(apiUrl + path);
  if (lang) url.searchParams.set('lang', lang);
  const response = await fetch(url, { method, headers: { ...(body !== undefined ? {'Content-Type':'application/json'} : {}), ...(!anonymous && getToken() ? {Authorization: 'Bearer ' + getToken()} : {}) }, ...(body !== undefined ? {body: JSON.stringify(body)} : {}) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error=new Error(data.message || 'Erreur API ' + response.status);
    error.status=response.status;
    throw error;
  }
  return data;
}
