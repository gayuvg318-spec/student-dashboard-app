import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/lib/api';
import { AuthContext, type AuthUser, type AuthSession } from '@/contexts/auth-context-state';
const userStorageKey = 'studentHub.user';
const tokenStorageKey = 'studentHub.token';
const authUserSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  email: z.string().email(),
  role: z.enum(['admin', 'student']),
});
const storedSessionSchema = z.object({
  token: z.string().min(1),
  user: authUserSchema,
});

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const token = window.localStorage.getItem(tokenStorageKey);
    const user = authUserSchema.parse(JSON.parse(window.localStorage.getItem(userStorageKey) ?? 'null'));
    if (!token) throw new Error('No saved token.');
    return storedSessionSchema.parse({ token, user });
  } catch {
    window.localStorage.removeItem(userStorageKey);
    window.localStorage.removeItem(tokenStorageKey);
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    queryClient.clear();
    window.localStorage.removeItem(userStorageKey);
    window.localStorage.removeItem(tokenStorageKey);
    setSession(null);
  }, [queryClient]);

  const acceptSession = useCallback((nextSession: AuthSession) => {
    queryClient.clear();
    window.localStorage.setItem(userStorageKey, JSON.stringify(nextSession.user));
    window.localStorage.setItem(tokenStorageKey, nextSession.token);
    setSession(nextSession);
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    const stored = readStoredSession();
    if (!stored) {
      setReady(true);
      return;
    }

    apiRequest('/auth/me')
      .then(body => {
        const result = z.object({ user: authUserSchema }).safeParse(body);
        if (!result.success) throw new Error('The authentication server returned an invalid session.');
        if (active) setSession({ ...stored, user: result.data.user });
      })
      .catch(() => {
        queryClient.clear();
        window.localStorage.removeItem(userStorageKey);
        window.localStorage.removeItem(tokenStorageKey);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    const handleUnauthorized = () => logout();
    window.addEventListener('studenthub:unauthorized', handleUnauthorized);
    return () => {
      active = false;
      window.removeEventListener('studenthub:unauthorized', handleUnauthorized);
    };
  }, [logout, queryClient]);

  const value = useMemo(() => ({ session, ready, acceptSession, logout }), [session, ready, acceptSession, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
