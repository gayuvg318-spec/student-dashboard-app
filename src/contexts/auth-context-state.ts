import { createContext } from 'react';

export type UserRole = 'admin' | 'student';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type AuthSession = {
  token: string;
  user: AuthUser;
};

export type AuthContextValue = {
  session: AuthSession | null;
  ready: boolean;
  acceptSession: (session: AuthSession) => void;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
