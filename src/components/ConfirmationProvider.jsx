import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Modal from './Modal';

const ConfirmationContext = createContext(null);

export function ConfirmationProvider({ children }) {
  const [request, setRequest] = useState(null);
  const pending = useRef(null);
  const confirm = useCallback(options => new Promise(resolve => {
    pending.current?.(false);
    pending.current = resolve;
    setRequest(typeof options === 'string' ? { message: options } : options);
  }), []);
  const finish = answer => {
    const resolve = pending.current;
    pending.current = null;
    setRequest(null);
    resolve?.(answer);
  };
  return <ConfirmationContext.Provider value={confirm}>
    {children}
    {request && <Modal title={request.title || 'Confirmer l’action'} onClose={() => finish(false)}>
      <p className="text-sm text-slate-700">{request.message}</p>
      {request.image && <img src={request.image} alt="Élément concerné" className="h-28 w-full rounded-lg object-contain bg-slate-50" />}
      <div className="flex flex-wrap justify-end gap-3 pt-3">
        <button type="button" autoFocus onClick={() => finish(false)} className="rounded-lg border border-slate-300 px-4 py-2">Annuler</button>
        <button type="button" onClick={() => finish(true)} className="rounded-lg bg-red-700 px-4 py-2 font-medium text-white hover:bg-red-800">{request.label || 'Confirmer'}</button>
      </div>
    </Modal>}
  </ConfirmationContext.Provider>;
}

export function useConfirm() {
  const confirm = useContext(ConfirmationContext);
  if (!confirm) throw new Error('ConfirmationProvider manquant');
  return confirm;
}
