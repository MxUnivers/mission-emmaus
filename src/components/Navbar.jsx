import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, House, Info, Users, BookOpen, CalendarDays, Images, Video, Mail, UserRound, LayoutDashboard, LogIn, LogOut } from 'lucide-react';
import NotificationBell from './NotificationBell';
import SideDrawer from './SideDrawer';
import LanguageFlag from './LanguageFlag';
import { siteSettings } from '../config/settings';
import { useTranslation } from '../hooks/useTranslation';
import { useAuth } from '../hooks/useAuth';
import { languages } from '../lib/languages';

const links=[['/','nav.home',House],['/about','nav.about',Info],['/communities','nav.communities',Users],
  ['/programs','nav.programs',BookOpen],['/events','nav.events',CalendarDays],['/gallery','nav.gallery',Images],
  ['/videos','nav.videos',Video],['/contact','nav.contact',Mail]];
const heroPaths=new Set(links.map(([path])=>path));

export default function Navbar(){
  const {t,lang,changeLang}=useTranslation();
  const {user,logout,isAdmin}=useAuth();
  const {pathname}=useLocation();
  const [scrolled,setScrolled]=useState(false),[drawer,setDrawer]=useState(false);
  const [langOpen,setLangOpen]=useState(false),[userOpen,setUserOpen]=useState(false);
  const solid=scrolled || !heroPaths.has(pathname);
  useEffect(()=>{
    const update=()=>setScrolled(window.scrollY>50);
    update();window.addEventListener('scroll',update);return()=>window.removeEventListener('scroll',update);
  },[]);
  useEffect(()=>{setDrawer(false);setLangOpen(false);setUserOpen(false);},[pathname]);
  useEffect(()=>{
    const media=window.matchMedia('(min-width: 1280px)');
    const change=()=>{if(media.matches)setDrawer(false);};
    media.addEventListener('change',change);return()=>media.removeEventListener('change',change);
  },[]);
  function goTop(){setDrawer(false);setUserOpen(false);window.scrollTo({top:0,behavior:'smooth'});}
  function signOut(){logout();setDrawer(false);setUserOpen(false);}
  const navClass='rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors '+
    (solid?'text-slate-700 hover:bg-slate-100':'text-white hover:bg-white/10');
  const drawerLink='flex items-center gap-3 rounded-lg px-3 py-3 font-medium text-slate-800 hover:bg-amber-50';
  return <nav aria-label="Navigation principale" className={'fixed inset-x-0 top-0 z-50 transition-colors '+
    (solid?'bg-white/95 shadow-sm backdrop-blur-md':'bg-transparent')}>
    <div className="flex h-16 items-center justify-between gap-3 px-4 md:h-20 md:px-6 xl:px-8">
      <Link to="/" onClick={goTop} className="flex min-w-0 items-center gap-2">
        {siteSettings.logo && <img src={siteSettings.logo} alt={siteSettings.logoAlt} className="h-10 w-10 rounded-full object-contain md:h-12 md:w-12"/>}
        <span className={'truncate text-lg font-bold md:text-xl '+(solid?'text-slate-900':'text-white')} style={{fontFamily:'Playfair Display, serif'}}>{siteSettings.siteName}</span>
      </Link>
      <div className="hidden items-center gap-0.5 xl:flex">
        {links.map(([path,key])=><Link key={path} to={path} onClick={goTop} aria-current={pathname===path?'page':undefined} className={navClass}>{t(key)}</Link>)}
        {user && <Link to="/account" onClick={goTop} className={navClass}>Mon compte</Link>}
        {isAdmin && <Link to="/admin" onClick={goTop} className={navClass}>{t('nav.admin')}</Link>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="relative hidden sm:block">
          <button type="button" aria-label="Choisir la langue" aria-expanded={langOpen} onClick={()=>{setLangOpen(v=>!v);setUserOpen(false);}} className={navClass}>
            <LanguageFlag code={lang}/> <span className="uppercase">{lang}</span></button>
          {langOpen && <div className="absolute right-0 top-full z-10 mt-2 w-44 rounded-xl border bg-white py-1 shadow-lg">
            {languages.map(l=><button key={l.code} onClick={()=>{changeLang(l.code);setLangOpen(false);}}
              className={'flex w-full items-center gap-3 px-3 py-2 text-left text-sm '+(lang===l.code?'bg-amber-50':'hover:bg-slate-50')}>
              <LanguageFlag code={l.code}/>{l.name}</button>)}</div>}
        </div>
        <NotificationBell user={user} dark={solid}/>
        {!user && <Link to="/login" className={'hidden xl:block '+navClass}>Connexion</Link>}
        {user && <div className="relative hidden xl:block">
          <button type="button" aria-label="Menu du compte" aria-expanded={userOpen} onClick={()=>{setUserOpen(v=>!v);setLangOpen(false);}} className={navClass}>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-white">{user.email?.charAt(0).toUpperCase()}</span></button>
          {userOpen && <div className="absolute right-0 top-full mt-2 w-44 rounded-xl border bg-white p-2 shadow-lg">
            <Link to="/account" onClick={goTop} className={drawerLink}>Mon compte</Link>
            <button onClick={signOut} className={drawerLink}>{t('nav.logout')}</button></div>}
        </div>}
        <button type="button" aria-label="Ouvrir le menu de navigation" aria-expanded={drawer} onClick={()=>{setDrawer(true);setLangOpen(false);setUserOpen(false);}}
          className={'rounded-lg p-2 xl:hidden '+(solid?'text-slate-800 hover:bg-slate-100':'text-white hover:bg-white/10')}><Menu size={24}/></button>
      </div>
    </div>
    {drawer && <SideDrawer title="Navigation" onClose={()=>setDrawer(false)}>{close=><>
      <div className="mb-4 flex items-center gap-3 border-b pb-4">
        {siteSettings.logo && <img src={siteSettings.logo} alt="" className="h-10 w-10 rounded-full object-contain"/>}
        <span className="font-semibold">{siteSettings.siteName}</span>
      </div>
      <div className="space-y-1" aria-label="Pages du site">
        {links.map(([path,key,Icon])=><Link key={path} to={path} onClick={()=>{goTop();close();}} aria-current={pathname===path?'page':undefined}
          className={drawerLink+(pathname===path?' bg-amber-100':'')}><Icon size={19}/>{t(key)}</Link>)}
        {user && <Link to="/account" onClick={()=>{goTop();close();}} className={drawerLink}><UserRound size={19}/>Mon compte</Link>}
        {isAdmin && <Link to="/admin" onClick={()=>{goTop();close();}} className={drawerLink}><LayoutDashboard size={19}/>{t('nav.admin')}</Link>}
        {!user && <Link to="/login" onClick={()=>{goTop();close();}} className={drawerLink}><LogIn size={19}/>Connexion</Link>}
        {user && <button onClick={()=>{signOut();close();}} className={drawerLink}><LogOut size={19}/>{t('nav.logout')}</button>}
      </div>
      <div className="mt-5 border-t pt-4"><p className="mb-2 text-sm font-semibold">{t('common.language')}</p>
        <div className="flex flex-wrap gap-2">{languages.map(l=><button key={l.code} type="button" aria-pressed={lang===l.code}
          onClick={()=>changeLang(l.code)} className={'flex items-center gap-2 rounded border px-2 py-1 text-sm '+(lang===l.code?'bg-amber-100':'bg-white')}>
          <LanguageFlag code={l.code}/>{l.name}</button>)}</div></div>
    </>}</SideDrawer>}
  </nav>;
}
