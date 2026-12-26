import { useEffect, useRef } from 'react';
import { useTranslation } from '../hooks/useTranslation';

export default function PhotoViewer({ photos, index, onChange, onClose, title='' }) {
  const { t }=useTranslation();
  const dialog=useRef(null);
  const touchStart=useRef(null);
  const photo=photos[index];
  function move(step) {
    if(photos.length>1)onChange((index+step+photos.length)%photos.length);
  }
  useEffect(()=>{
    const element=dialog.current;
    element.showModal();
    return ()=>{if(element.open)element.close();};
  },[]);
  if(!photo)return null;
  return <dialog ref={dialog} aria-label={title || t('common.photos')}
    className="m-auto max-h-[95dvh] w-[min(96vw,80rem)] max-w-none rounded-xl bg-slate-950 p-0 text-white backdrop:bg-black/85"
    onCancel={e=>{e.preventDefault();onClose();}}
    onClick={e=>{if(e.target===e.currentTarget)onClose();}}
    onKeyDown={e=>{
      if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}
      if(e.key==='ArrowRight'){e.preventDefault();move(1);}
    }}>
    <div className="relative flex flex-col items-center gap-3 p-3 sm:p-5"
      onTouchStart={e=>{touchStart.current=e.touches[0].clientX;}}
      onTouchEnd={e=>{
        if(touchStart.current===null)return;
        const delta=e.changedTouches[0].clientX-touchStart.current;
        if(Math.abs(delta)>50)move(delta<0?1:-1);
        touchStart.current=null;
      }}>
      <button type="button" onClick={onClose} aria-label={t('common.close')}
        className="self-end rounded-lg border border-white/30 px-3 py-2">✕</button>
      <img src={photo.imageUrl} alt={photo.caption || title || t('common.photos')}
        className="max-h-[65dvh] max-w-full rounded object-contain" />
      {photo.caption && <p className="text-center">{photo.caption}</p>}
      <div className="flex w-full items-center justify-center gap-3 sm:gap-6">
        <button type="button" disabled={photos.length<2} onClick={()=>move(-1)}
          className="rounded-lg border border-white/40 px-3 py-2 disabled:opacity-40">← {t('common.previous')}</button>
        <span aria-live="polite">{index+1} / {photos.length}</span>
        <button type="button" disabled={photos.length<2} onClick={()=>move(1)}
          className="rounded-lg border border-white/40 px-3 py-2 disabled:opacity-40">{t('common.next')} →</button>
      </div>
    </div>
  </dialog>;
}
