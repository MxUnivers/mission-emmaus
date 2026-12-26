import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from '../hooks/useTranslation';
import { siteSettings } from '../config/settings';

const publicPages = new Set(['about','communities','programs','events','gallery','videos','contact']);
const accountPages = { login:'nav.login', register:'login.signUp' };

export default function DocumentTitle(){
  const {pathname}=useLocation();
  const {t,blocks,lang,settingsVersion}=useTranslation();
  useEffect(()=>{
    const [page,slug]=pathname.split('/').filter(Boolean);
    let label='';
    if(publicPages.has(page)) label=blocks[page+'.hero']?.title || t('nav.'+page);
    else if(page==='legal' && slug) label=blocks['legal.'+slug]?.title || '';
    else if(page==='login' || page==='register') label=t(accountPages[page]);
    const name=siteSettings.siteName || 'Emmaüs';
    document.title=typeof label==='string' && label && label!==name ? label+' · '+name : name;
  },[pathname,t,blocks,lang,settingsVersion]);
  return null;
}
