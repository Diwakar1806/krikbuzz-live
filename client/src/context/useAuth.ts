import { createContext, useContext } from 'react';
import type { AuthUser, LoginPayload, SignupPayload } from '../types/cricket';

export type AuthModalMode = 'login' | 'signup';

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  authModalReason: string | null;
  sessionNotice: string | null;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  signup: (payload: SignupPayload) => Promise<AuthUser>;
  logout: () => void;
  openAuthModal: (mode?: AuthModalMode, reason?: string) => void;
  closeAuthModal: () => void;
  clearSessionNotice: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
