const flags = {
  fr: <><path fill="#0055A4" d="M0 0h20v40H0z"/><path fill="#fff" d="M20 0h20v40H20z"/><path fill="#EF4135" d="M40 0h20v40H40z"/></>,
  it: <><path fill="#009246" d="M0 0h20v40H0z"/><path fill="#fff" d="M20 0h20v40H20z"/><path fill="#CE2B37" d="M40 0h20v40H40z"/></>,
  de: <><path fill="#000" d="M0 0h60v14H0z"/><path fill="#DD0000" d="M0 13h60v14H0z"/><path fill="#FFCE00" d="M0 27h60v13H0z"/></>,
  es: <><path fill="#AA151B" d="M0 0h60v40H0z"/><path fill="#F1BF00" d="M0 10h60v20H0z"/><path fill="#AA151B" d="M19 16h6v7l-3 3-3-3z"/><path fill="#D69B24" d="M18 14h8v3h-8z"/><path fill="#fff" d="M21 18h2v4h-2z"/></>,
  pt: <><path fill="#006600" d="M0 0h24v40H0z"/><path fill="#FF0000" d="M24 0h36v40H24z"/><circle cx="24" cy="20" r="8" fill="none" stroke="#FFDD00" strokeWidth="2"/><path fill="#fff" stroke="#C00" strokeWidth="2" d="M20 15h8v7l-4 4-4-4z"/><path fill="#039" d="M23 17h2v5h-2z"/></>,
  en: <><path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" strokeWidth="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#C8102E" strokeWidth="3" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" strokeWidth="13" d="M30 0v40M0 20h60"/><path stroke="#C8102E" strokeWidth="7" d="M30 0v40M0 20h60"/></>,
  zh: <><path fill="#DE2910" d="M0 0h60v40H0z"/><path fill="#FFDE00" d="m12 4 1.7 5.1H19l-4.3 3.2 1.7 5.1-4.4-3.2-4.4 3.2 1.7-5.1L5 9.1h5.3z"/>
    {[['23','5'],['27','10'],['27','16'],['23','21']].map(([x,y])=><path key={y} fill="#FFDE00" transform={'translate('+x+' '+y+')'} d="m0-2 .6 1.4 1.5.1-1.2 1 .4 1.5L0 1.1l-1.3.9.4-1.5-1.2-1 1.5-.1z"/>)}</>
};

export default function LanguageFlag({ code, className='' }) {
  if (!flags[code]) return null;
  return <svg aria-hidden="true" viewBox="0 0 60 40" className={'inline-block h-4 w-6 shrink-0 overflow-hidden rounded-sm '+className}>{flags[code]}</svg>;
}
