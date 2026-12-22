import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  clearStoredToken,
  fetchMe,
  getStoredToken,
  login as apiLogin,
  setStoredToken,
  setUnauthorizedHandler,
  signup as apiSignup,
} from '../lib/api';
import { queryClient } from '../lib/queryClient';
import type { AuthUser, LoginPayload, SignupPayload } from '../types/cricket';
import { AuthModal } from '../components/auth/AuthModal';
import {
  AuthContext,
  type AuthContextValue,
  type AuthModalMode,
} from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(() =>
    Boolean(getStoredToken())
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const clearUserState = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
    queryClient.removeQueries({ queryKey: ['predictions'] });
  }, []);

  // Automatically clear stale sessions when any authenticated API call returns 401
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearUserState();
      setSessionNotice('Your session expired. Please sign in again.');
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearUserState]);

  // Verify any stored JWT on initial mount; ignore stale results on StrictMode unmount
  useEffect(() => {
    const stored = getStoredToken();
    if (!stored) {
      return;
    }

    let active = true;
    fetchMe({ notifyUnauthorized: false })
      .then((res) => {
        if (!active) return;
        setToken(stored);
        setUser(res.user);
      })
      .catch(() => {
        if (!active) return;
        clearUserState();
      })
      .finally(() => {
        if (!active) return;
        setIsBootstrapping(false);
      });

    return () => {
      active = false;
    };
  }, [clearUserState]);

  const openAuthModal = useCallback(
    (mode: AuthModalMode = 'login', reason?: string) => {
      setAuthModalMode(mode);
      setAuthModalReason(reason ?? null);
      setAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalReason(null);
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const res = await apiLogin(payload);
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setSessionNotice(null);
    setAuthModalOpen(false);
    setAuthModalReason(null);
    return res.user;
  }, []);

  const signup = useCallback(
    async (payload: SignupPayload): Promise<AuthUser> => {
      const res = await apiSignup(payload);
      setStoredToken(res.token);
      setToken(res.token);
      setUser(res.user);
      setSessionNotice(null);
      setAuthModalOpen(false);
      setAuthModalReason(null);
      return res.user;
    },
    []
  );

  const logout = useCallback(() => {
    clearUserState();
    setSessionNotice(null);
  }, [clearUserState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isBootstrapping,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'admin',
      authModalOpen,
      authModalMode,
      authModalReason,
      sessionNotice,
      login,
      signup,
      logout,
      openAuthModal,
      closeAuthModal,
      clearSessionNotice,
    }),
    [
      user,
      token,
      isBootstrapping,
      authModalOpen,
      authModalMode,
      authModalReason,
      sessionNotice,
      login,
      signup,
      logout,
      openAuthModal,
      closeAuthModal,
      clearSessionNotice,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthModal />
    </AuthContext.Provider>
  );
}
