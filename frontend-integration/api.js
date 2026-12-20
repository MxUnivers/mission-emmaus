/**
 * Client API Emmaüs — à copier dans mission-emmaus-web/src/lib/api.js
 * Remplace supabase.js + useSupabaseData.jsx : tout vient de l'API Mongoose.
 */
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export function getToken() {
  return localStorage.getItem('emmaus_token') || '';
}
export function setToken(t) {
  if (t) localStorage.setItem('emmaus_token', t);
  else localStorage.removeItem('emmaus_token');
}

export async function apiFetch(path, { method = 'GET', body, lang, token } = {}) {
  const url = new URL(API_URL + path);
  if (lang) url.searchParams.set('lang', lang);
  const res = await fetch(url.toString(), {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token || getToken() ? { Authorization: `Bearer ${token || getToken()}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Erreur API ${res.status}`);
  return data;
}

// Auth
export const login = (email, password) => apiFetch('/api/auth/login', { method: 'POST', body: { email, password } });
export const register = (email, password) => apiFetch('/api/auth/register', { method: 'POST', body: { email, password } });
export const fetchMe = () => apiFetch('/api/auth/me');

// Ressources paginées : { data, pagination }
export const fetchCollection = (name, params = {}) => {
  const q = new URLSearchParams(params).toString();
  return apiFetch(`/api/${name}${q ? `?${q}` : ''}`);
};
export const fetchOne = (name, id, lang) => apiFetch(`/api/${name}/${id}`, { lang });
export const createOne = (name, body) => apiFetch(`/api/${name}`, { method: 'POST', body });
export const updateOne = (name, id, body) => apiFetch(`/api/${name}/${id}`, { method: 'PUT', body });
export const deleteOne = (name, id) => apiFetch(`/api/${name}/${id}`, { method: 'DELETE' });

// Contact public
export const sendMessage = (body) => apiFetch('/api/messages', { method: 'POST', body });

// React hook : remplace useSupabaseData('events', { limit: 3 })
import { useState, useEffect } from 'react';
export function useApiData(collection, { lang = 'fr', limit = null, ...params } = {}) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchCollection(collection, { lang, ...(limit ? { limit } : {}), ...params })
      .then((r) => alive && setData(r.data || []))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, lang, limit, JSON.stringify(params)]);
  return { data, loading, error };
}
