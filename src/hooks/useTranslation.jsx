import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { translations } from '../config/translations';
import { apiFetch } from '../lib/api';
const localeMap = { fr:'fr-FR', en:'en-US', de:'de-DE', zh:'zh-CN', es:'es-ES', it:'it-IT', pt:'pt-PT' };
const TranslationContext = createContext(null);
const bindings = {
  'footer.aboutText':['footer.about','content'],
  'hero.welcome':['home.hero','title'], 'hero.subtitle':['home.hero','subtitle'],
  'hero.verse':['home.hero','content'], 'hero.verseRef':['home.hero','content2'],
  'hero.ctaPrimary':['home.hero','ctaLabel'], 'hero.ctaSecondary':['home.hero','ctaLabel2'],
  'about.history':['about.history','title'], 'about.historyText1':['about.history','content'],
  'about.historyText2':['about.history','content2'], 'about.historyText3':['about.history','content3'],
  'about.vision':['about.vision','title'], 'about.mission':['about.mission','title'],
  'about.pastor':['about.pastor','title'], 'about.pastorBio1':['about.pastor','content'],
  'about.pastorBio2':['about.pastor','content2'], 'about.pastorBio3':['about.pastor','content3'],
  'about.goals':['about.goals','title'], 'about.goalsList':['about.goals','items'],
  'contact.info':['contact.info','title'],
  'programs.ctaTitle':['programs.cta','title'], 'programs.ctaSubtitle':['programs.cta','content'],
  'communities.intro':['communities.intro','content'],
  'videos.subscribeTitle':['videos.subscribe','title'], 'videos.subscribeDesc':['videos.subscribe','content']
};
export function TranslationProvider({children}) {
  const [lang,setLang]=useState('fr');
  const [blocks,setBlocks]=useState({});
  const [settingsVersion,setSettingsVersion]=useState(0);
  const refreshSettings=useCallback(()=>setSettingsVersion(v=>v+1),[]);
  useEffect(() => {
    let live=true;
    setBlocks({});
    async function load(){
      const blocks=[];
      for(let page=1,pages=1;live && page<=pages;page++){
        const r=await apiFetch('/api/pages?published=true&limit=100&page='+page,{lang,anonymous:true});
        blocks.push(...(r.data || []));pages=r.pagination?.pages || 1;
      }
      if(live)setBlocks(Object.fromEntries(blocks.map(b=>[b.key,b])));
    }
    load().catch(() => { if(live) setBlocks({}); });
    return () => {live=false;};
  },[lang]);
  const t=useCallback(key => {
    const binding=bindings[key];
    const value=binding && blocks[binding[0]]?.[binding[1]];
    if (value && (typeof value === 'string' || Array.isArray(value))) {
      if (key === 'about.goalsList') return value.map(x=>x.title).filter(Boolean);
      return value;
    }
    let fallback=translations[lang];
    for(const part of key.split('.')) fallback=fallback?.[part];
    return fallback || key;
  },[lang,blocks]);
  const changeLang=useCallback(l=>{setLang(l);document.documentElement.lang=l;},[]);
  return <TranslationContext.Provider value={{lang,t,changeLang,locale:localeMap[lang] || 'fr-FR',blocks,settingsVersion,refreshSettings}}>{children}</TranslationContext.Provider>;
}
export function useTranslation() { return useContext(TranslationContext); }
