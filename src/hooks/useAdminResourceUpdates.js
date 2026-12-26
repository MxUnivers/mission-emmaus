import { useEffect, useRef } from 'react';

// Actualise les listes sans remplacer les formulaires en cours de saisie.
export function useAdminResourceUpdates(resources, onUpdate) {
  const callback = useRef(onUpdate);
  callback.current = onUpdate;
  const keys = (Array.isArray(resources) ? resources : [resources]).join(',');
  useEffect(() => {
    const allowed = new Set(keys.split(','));
    let timer;
    function receive(event) {
      if (!allowed.has(event.detail) && !(event.detail === '*' && keys)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        Promise.resolve().then(() => callback.current()).catch(() => {});
      }, 200);
    }
    window.addEventListener('emmaus:state', receive);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('emmaus:state', receive);
    };
  }, [keys]);
}
