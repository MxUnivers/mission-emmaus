import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { translations } from '../config/translations';
import { apiFetch, apiUrl } from '../lib/api';
const localeMap = { fr:'fr-FR', en:'en-US', de:'de-DE', zh:'zh-CN', es:'es-ES', it:'it-IT', pt:'pt-PT' };
function initialLanguage(){
  try{
    const fromLink=new URLSearchParams(window.location.search).get('locale');
    const saved=localStorage.getItem('emmaus_language');
    return [fromLink,saved].find(l=>Object.hasOwn(localeMap,l)) || 'fr';
  }catch{return 'fr';}
}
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
  const [lang,setLang]=useState(initialLanguage);
  useEffect(()=>{document.documentElement.lang=lang;},[lang]);
  const [blocks,setBlocks]=useState({});
  const [uiTranslations,setUiTranslations]=useState({lang:null,values:{}});
  const [contentVersion,setContentVersion]=useState(0);
  const [settingsReloadVersion,setSettingsReloadVersion]=useState(0);
  const refreshContent=useCallback(()=>setContentVersion(v=>v+1),[]);
  const reloadSettings=useCallback(()=>setSettingsReloadVersion(v=>v+1),[]);
  const [settingsVersion,setSettingsVersion]=useState(0);
  const refreshSettings=useCallback(()=>setSettingsVersion(v=>v+1),[]);
  const [publicVersions,setPublicVersions]=useState({});
  useEffect(()=>{
    const resources=new Set(['events','videos','gallery','programs','communities','testimonials','pages','settings','translations']);
    let connected=false,source;
    function refresh(resource='*'){
      if(resource!=='*' && !resources.has(resource))return;
      setPublicVersions(v=>({...v,[resource]:(v[resource] || 0)+1}));
      if(['*','pages','translations'].includes(resource))refreshContent();
      if(['*','settings'].includes(resource))reloadSettings();
    }
    if(typeof EventSource!=='undefined'){
      source=new EventSource(apiUrl+'/api/content/stream');
      source.onopen=()=>{connected=true;};
      source.onerror=()=>{connected=false;};
      source.addEventListener('content',event=>{
        try{refresh(JSON.parse(event.data).resource);}catch{}
      });
    }
    function onFocus(){if(!connected && !document.hidden)refresh();}
    const timer=setInterval(onFocus,60000);
    window.addEventListener('focus',onFocus);
    return()=>{source?.close();clearInterval(timer);window.removeEventListener('focus',onFocus);};
  },[refreshContent,reloadSettings]);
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
  },[lang,contentVersion]);
  useEffect(()=>{
    let live=true;
    apiFetch('/api/translations',{lang,anonymous:true})
      .then(values=>{if(live)setUiTranslations({lang,values});})
      .catch(()=>{if(live)setUiTranslations({lang,values:{}});});
    return()=>{live=false;};
  },[lang,contentVersion]);
  const t=useCallback(key => {
    const binding=bindings[key];
    const value=binding && blocks[binding[0]]?.[binding[1]];
    if (typeof value === 'string' || Array.isArray(value)) {
      if (key === 'about.goalsList') return value.map(x=>x.title).filter(Boolean);
      return value;
    }
    let dynamic=uiTranslations.lang===lang?uiTranslations.values:undefined;
    for(const part of key.split('.'))dynamic=dynamic?.[part];
    if(typeof dynamic==='string' && dynamic)return dynamic;
    let fallback=translations[lang];
    for(const part of key.split('.')) fallback=fallback?.[part];
    return fallback || key;
  },[lang,blocks,uiTranslations]);
  const changeLang=useCallback(l=>{
    if(!Object.hasOwn(localeMap,l))return;
    setLang(l);
    try{
      localStorage.setItem('emmaus_language',l);
      const url=new URL(window.location.href);
      if(url.searchParams.has('locale')){url.searchParams.set('locale',l);window.history.replaceState(window.history.state,'',url);}
    }catch{}
  },[]);
  return <TranslationContext.Provider value={{lang,t,changeLang,locale:localeMap[lang] || 'fr-FR',blocks,
    settingsVersion,refreshSettings,settingsReloadVersion,reloadSettings,refreshContent,publicVersions}}>{children}</TranslationContext.Provider>;
}
export function useTranslation() { return useContext(TranslationContext); }

export function useContentRevision(resource) {
  const {publicVersions}=useTranslation();
  return (publicVersions['*'] || 0)+':'+(publicVersions[resource] || 0);
}
