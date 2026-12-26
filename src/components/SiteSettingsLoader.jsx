import { useEffect, useState } from 'react';
import { siteSettings } from '../config/settings';
import { apiFetch } from '../lib/api';
import { useTranslation } from '../hooks/useTranslation';
const defaults=structuredClone(siteSettings);
export default function SiteSettingsLoader({children}){
 const {lang,refreshSettings,settingsReloadVersion}=useTranslation();const [ready,setReady]=useState(false);
 useEffect(()=>{let live=true;apiFetch('/api/settings',{lang}).then(s=>{
   if(!live)return;
   Object.assign(siteSettings,structuredClone(defaults));
   for(const key of ['siteName','tagline','logoAlt','newsletterImage','phone','whatsapp','address','vision','mission','homeMediaOrder'])
     if(s[key]!=null)siteSettings[key]=s[key];
   siteSettings.logo=s.logo || defaults.logo;
   const icon=document.querySelector('link[rel="icon"]');
   if(icon)icon.href=siteSettings.logo;
   for(const key of ['colors','social','serviceTimes','pastor'])siteSettings[key]={...defaults[key],...(s[key] || {})};
   for(const [list,legacy] of [['phones','phone'],['whatsappNumbers','whatsapp'],['addresses','address']]){
     siteSettings[legacy]=s[legacy] || '';
     siteSettings[list]=Array.isArray(s[list])?s[list]:(s[legacy]?[s[legacy]]:[]);
   }
   siteSettings.footer={...defaults.footer,copyright:s.copyright ?? defaults.footer.copyright,slogan:s.slogan ?? defaults.footer.slogan};
   siteSettings.footerAbout=s.footerText;
   refreshSettings();setReady(true);
 }).catch(()=>live && setReady(true));return()=>{live=false;};},[lang,refreshSettings,settingsReloadVersion]);
 return ready?children:null;
}

