import { useEffect, useRef } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Protects a group of routes: guests go home with the login panel open, other roles go to their account page
export default function RequireAuth({ roles }) {
  const { user, ready, openAuth } = useAuth();
  const wasLoggedIn = useRef(Boolean(user));
  if (user) wasLoggedIn.current = true;
  const isGuest = ready && !user;

  // Not after a logout: only when a guest opens a protected page
  useEffect(() => { if (isGuest && !wasLoggedIn.current) openAuth('protected'); }, [isGuest, openAuth]);

  if (!ready) return null;
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/account" replace />;
  return <Outlet />;
}
