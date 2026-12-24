import { siteSettings } from '../config/settings';
const icons={facebook:'ri-facebook-fill',instagram:'ri-instagram-line',youtube:'ri-youtube-fill',twitter:'ri-twitter-x-line',x:'ri-twitter-x-line',tiktok:'ri-tiktok-line'};
export default function SocialLinks(){
 const links=Object.entries(icons).filter(([key])=>/^https?:\/\//i.test(siteSettings.social?.[key] || ''))
   .filter(([key])=>key!=='twitter' || !siteSettings.social?.x);
 return <div className="flex flex-wrap gap-3">{links.map(([key,icon])=><a key={key} href={siteSettings.social[key]}
   aria-label={key} target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center hover:bg-amber-500 hover:text-white"><i className={icon}/></a>)}</div>;
}
