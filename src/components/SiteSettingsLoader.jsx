import { useEffect, useState } from 'react';
import { siteSettings } from '../config/settings';
import { apiFetch } from '../lib/api';
import { useTranslation } from '../hooks/useTranslation';
export default function SiteSettingsLoader({children}){
 const {lang,refreshSettings,settingsReloadVersion}=useTranslation();const [ready,setReady]=useState(false);
 useEffect(()=>{let live=true;apiFetch('/api/settings',{lang}).then(s=>{
   if(!live)return;
   for(const key of ['siteName','tagline','logo','logoAlt','newsletterImage','phone','phones','whatsapp','whatsappNumbers','address','addresses','colors','social','serviceTimes','pastor','vision','mission']) if(s[key]!==undefined && s[key]!=='') siteSettings[key]=s[key];
   siteSettings.footer={...siteSettings.footer,copyright:s.copyright || siteSettings.footer.copyright,slogan:s.slogan || siteSettings.footer.slogan};
   siteSettings.footerAbout=s.footerText;
   refreshSettings();setReady(true);
 }).catch(()=>live && setReady(true));return()=>{live=false;};},[lang,refreshSettings,settingsReloadVersion]);
 return ready?children:null;
}

