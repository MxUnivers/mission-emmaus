import { useEffect, useRef } from 'react';
export default function Modal({title,onClose,children}){
 const ref=useRef(null);
 useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>{if(dialog.open)dialog.close();};},[]);
 return <dialog ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();onClose();}}
   onClick={e=>{if(e.target===e.currentTarget)onClose();}}
   className="rounded-xl p-0 w-[min(48rem,calc(100vw-2rem))] max-w-none max-h-[90vh] overflow-y-auto backdrop:bg-black/50 shadow-xl">
   <div className="bg-white p-5 space-y-3">
     <div className="flex justify-between items-center"><h2 className="text-xl font-bold">{title}</h2>
       <button type="button" onClick={onClose} aria-label="Fermer" className="p-2">✕</button></div>
     {children}
   </div>
 </dialog>;
}
