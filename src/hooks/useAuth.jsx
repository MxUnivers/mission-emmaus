import { createContext, useContext, useState, useEffect } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';
import { isManagementRole } from '../lib/accountNavigation';
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user,setUser]=useState(null);
  const [loading,setLoading]=useState(true);
  useEffect(() => {
    if (!getToken()) { setLoading(false); return; }
    apiFetch('/api/auth/me').then(setUser).catch(() => setToken('')).finally(() => setLoading(false));
  }, []);
  async function authenticate(path,email,password,profile={}) {
    const data=await apiFetch('/api/auth/'+path,{method:'POST',body:{...profile,email,password}});
    setToken(data.token); setUser(data.user); return data;
  }
  const logout=() => { setToken(''); setUser(null); };
  const role=user?.role || null;
  const isAdmin=isManagementRole(role);
  const refreshRole=async () => setUser(await apiFetch('/api/auth/me'));
  if(loading) return null;
  return <AuthContext.Provider value={{user,role,loading,isAdmin,logout,refreshRole,login:(e,p)=>authenticate('login',e,p),register:(e,p,profile)=>authenticate('register',e,p,profile)}}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }
export default AuthProvider;
