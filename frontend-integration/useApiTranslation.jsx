/**
 * useApiTranslation — à copier dans mission-emmaus-web/src/hooks/useApiTranslation.jsx
 * Remplace useTranslation.jsx : les objets de traduction viennent de l'API
 * (GET /api/translations?lang=xx) au lieu du fichier translations.js.
 * Même API : { lang, t, changeLang, locale } — aucun changement dans les pages !
 */
import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { apiFetch } from '../lib/api.js';

const localeMap = { fr: 'fr-FR', en: 'en-US', de: 'de-DE', zh: 'zh-CN', es: 'es-ES', it: 'it-IT', pt: 'pt-PT' };
const TranslationContext = createContext(null);

export function TranslationProvider({ children }) {
  const [lang, setLang] = useState(localStorage.getItem('emmaus_lang') || 'fr');
  const [dict, setDict] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiFetch('/api/translations', { lang })
      .then((d) => alive && setDict(d || {}))
      .catch(() => alive && setDict({}))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [lang]);

  const t = useCallback((keyPath) => {
    const keys = keyPath.split('.');
    let value = dict;
    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) value = value[key];
      else return keyPath;
    }
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value; // ex about.goalsList
    return keyPath;
  }, [dict]);

  const changeLang = useCallback((newLang) => {
    setLang(newLang);
    localStorage.setItem('emmaus_lang', newLang);
    document.documentElement.lang = newLang;
  }, []);

  return (
    <TranslationContext.Provider value={{ lang, t, changeLang, locale: localeMap[lang] || 'fr-FR', loading }}>
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const ctx = useContext(TranslationContext);
  if (!ctx) throw new Error('useTranslation must be used within TranslationProvider');
  return ctx;
}
