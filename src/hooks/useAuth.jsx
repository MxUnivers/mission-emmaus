import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';
import { isManagementRole } from '../lib/accountNavigation';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user,setUser]=useState(null);
  const [loading,setLoading]=useState(true);
  const syncSession=useCallback(async()=>{
    const token=getToken();
    if(!token)return null;
    try{
      const current=await apiFetch('/api/auth/me');
      if(getToken()===token)setUser(previous=>JSON.stringify(previous)===JSON.stringify(current)?previous:current);
      return current;
    }catch(error){
      if(error.status===401){
        if(getToken()===token){setToken('');setUser(null);}
        return null;
      }
      throw error;
    }
  },[]);
  useEffect(() => {
    syncSession().catch(()=>{}).finally(()=>setLoading(false));
    const onFocus=()=>{if(getToken())syncSession().catch(()=>{});};
    const onStorage=event=>{
      if(event.key!=='emmaus_token' && event.key!==null)return;
      if(getToken())syncSession().catch(()=>{});else setUser(null);
    };
    const timer=setInterval(()=>{if(getToken() && !document.hidden)syncSession().catch(()=>{});},60000);
    window.addEventListener('focus',onFocus);
    window.addEventListener('storage',onStorage);
    return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus);window.removeEventListener('storage',onStorage);};
  }, [syncSession]);
  async function authenticate(path,email,password,profile={}) {
    const data=await apiFetch('/api/auth/'+path,{method:'POST',body:{...profile,email,password}});
    setToken(data.token); setUser(data.user); return data;
  }
  const logout=() => { setToken(''); setUser(null); };
  const role=user?.role || null;
  const isAdmin=isManagementRole(role);
  if(loading) return null;
  return <AuthContext.Provider value={{user,role,loading,isAdmin,logout,refreshRole:syncSession,login:(e,p)=>authenticate('login',e,p),register:(e,p,profile)=>authenticate('register',e,p,profile)}}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }
export default AuthProvider;
