import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, apiUrl, getToken } from '../lib/api';
import { useTranslation } from '../hooks/useTranslation';
import { useAuth } from '../hooks/useAuth';

export default function NotificationBell({ user, dark }) {
  const {lang,t}=useTranslation();
  const {refreshRole}=useAuth();
  const [items,setItems]=useState([]);
  const [open,setOpen]=useState(false);
  const [error,setError]=useState('');
  const refresh=useCallback(async()=>{
    const data=await apiFetch('/api/notifications',{lang});
    setItems(data.data || []);
  },[lang]);
  useEffect(()=>{
    if(!user){setItems([]);setOpen(false);return;}
    const controller=new AbortController();
    let timer;
    const update=()=>refresh().catch(()=>{});
    async function stream(){
      while(!controller.signal.aborted){
        try {
          const response=await fetch(apiUrl+'/api/notifications/stream',{
            headers:{Authorization:'Bearer '+getToken()},signal:controller.signal
          });
          if(response.status===401){
            await refreshRole().catch(()=>{});
            if(!getToken())return;
            throw Error('Session à renouveler');
          }
          if(!response.ok || !response.body)throw Error('Connexion indisponible');
          // Un changement de rôle ferme le flux précédent. Relire les droits à la reconnexion.
          await refreshRole().catch(()=>{});
          if(controller.signal.aborted)return;
          update();
          window.dispatchEvent(new CustomEvent('emmaus:state',{detail:'*'}));
          const reader=response.body.getReader();
          const decoder=new TextDecoder();let buffer='';
          try{
            while(!controller.signal.aborted){
              const {done,value}=await reader.read();if(done)break;
              buffer+=decoder.decode(value,{stream:true});
              let end;
              while((end=buffer.indexOf('\n\n'))!==-1){
                const frame=buffer.slice(0,end);buffer=buffer.slice(end+2);
                const data=frame.split('\n').find(line=>line.startsWith('data:'));
                if(!data)continue;
                try {
                  const event=JSON.parse(data.slice(5).trim());
                  if(event.type==='state')window.dispatchEvent(new CustomEvent('emmaus:state',{detail:event.id}));
                  else update();
                } catch {}
              }
            }
          }finally{reader.releaseLock();}
        }catch{if(controller.signal.aborted)return;}
        if(!controller.signal.aborted)await new Promise(resolve=>{timer=setTimeout(resolve,5000);});
      }
    }
    update();stream();
    const interval=setInterval(update,60000);
    window.addEventListener('focus',update);
    return ()=>{controller.abort();clearTimeout(timer);clearInterval(interval);window.removeEventListener('focus',update);};
  },[user,refresh,refreshRole]);
  async function markRead(){
    try{await apiFetch('/api/notifications/read',{method:'POST'});setItems([]);setError('');}
    catch(e){setError(e.message);}
  }
  if(!user)return null;
  return <div className="relative">
    <button type="button" aria-label={t('engagement.notifications')} aria-expanded={open} onClick={()=>setOpen(!open)}
      className={'relative rounded-lg p-2 '+(dark?'text-gray-800':'text-white')}>
      <i className="ri-notification-3-line text-xl"/>
      {items.length>0 && <span className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full text-xs px-1">{items.length}</span>}
    </button>
    {open && <div className="absolute right-0 top-full mt-2 w-72 max-w-[85vw] bg-white text-gray-800 rounded-xl shadow-lg border z-50 p-3">
      <div className="flex justify-between items-center gap-2 mb-2">
        <strong>{t('engagement.notifications')}</strong>
        {items.length>0 && <button onClick={markRead} className="text-xs underline">{t('engagement.markRead')}</button>}
      </div>
      {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
      {!items.length && <p className="text-sm text-gray-500">{t('engagement.none')}</p>}
      <div className="max-h-72 overflow-y-auto">
        {items.map(item=><Link key={item.type+item.id} to={item.url} onClick={()=>setOpen(false)}
          className="block border-t py-2 text-sm hover:underline">
          {item.type==='contact' && <span className="font-semibold">{t('admin.messages')} · </span>}
          {item.title || t('engagement.publication')}
        </Link>)}
      </div>
    </div>}
  </div>;
}
