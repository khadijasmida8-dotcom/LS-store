import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, TOKEN_KEY } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);
  // Why the login panel was opened (e.g. 'order'), shown as a message above the form
  const [authReason, setAuthReason] = useState(null);
  const [ready, setReady] = useState(() => !localStorage.getItem(TOKEN_KEY));

  const refreshUser = useCallback(
    () => api('/auth/me').then(({ user }) => setUser(user)).catch((err) => {
      if (err.status === 401) { localStorage.removeItem(TOKEN_KEY); setUser(null); }
    }),
    []
  );

  useEffect(() => {
    if (localStorage.getItem(TOKEN_KEY)) refreshUser().finally(() => setReady(true));
  }, [refreshUser]);

  const handleAuth = ({ token, user }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(user);
    setPanelOpen(false);
    setAuthReason(null);
  };

  const openAuth = useCallback((reason = null) => { setAuthReason(reason); setPanelOpen(true); }, []);
  const closeAuth = useCallback(() => { setPanelOpen(false); setAuthReason(null); }, []);
  const login = useCallback((email, password) => api('/auth/login', { body: { email, password } }).then(handleAuth), []);
  const register = useCallback((fields) => api('/auth/register', { body: fields }).then(handleAuth), []);
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout, refreshUser, panelOpen, authReason, openAuth, closeAuth }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
