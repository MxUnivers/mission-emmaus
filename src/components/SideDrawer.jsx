import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export default function SideDrawer({title,onClose,children,side='right'}){
  const dialog=useRef(null),timer=useRef(null),closing=useRef(false),closeRef=useRef(onClose);
  const [visible,setVisible]=useState(false);
  closeRef.current=onClose;
  useEffect(()=>{
    const element=dialog.current,previousOverflow=document.body.style.overflow;
    element.showModal();document.body.style.overflow='hidden';
    const frame=requestAnimationFrame(()=>setVisible(true));
    return()=>{cancelAnimationFrame(frame);clearTimeout(timer.current);document.body.style.overflow=previousOverflow;
      if(element.open)element.close();};
  },[]);
  function close(){
    if(closing.current)return;
    closing.current=true;setVisible(false);
    timer.current=setTimeout(()=>closeRef.current(),220);
  }
  const position=side==='left'?'left-0 '+(visible?'translate-x-0':'-translate-x-full'):
    'right-0 '+(visible?'translate-x-0':'translate-x-full');
  return <dialog ref={dialog} aria-label={title} onCancel={e=>{e.preventDefault();close();}}
    onClick={e=>{if(e.target===e.currentTarget)close();}}
    className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 backdrop:bg-transparent">
    <button type="button" tabIndex={-1} aria-label="Fermer le panneau" onClick={close}
      className={'absolute inset-0 bg-black transition-opacity duration-200 motion-reduce:transition-none '+(visible?'opacity-50':'opacity-0')}/>
    <section className={'absolute top-0 flex h-full w-[min(88vw,22rem)] flex-col bg-white shadow-xl transition-transform duration-200 ease-out motion-reduce:transition-none '+position}>
      <header className="flex items-center justify-between border-b px-4 py-3"><h2 className="font-semibold text-slate-900">{title}</h2>
        <button autoFocus type="button" aria-label="Fermer le menu" onClick={close} className="rounded p-2 hover:bg-slate-100"><X size={21}/></button></header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{typeof children==='function'?children(close):children}</div>
    </section>
  </dialog>;
}
