import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Eye, EyeOff, Loader2, Shield, Sparkles, X } from 'lucide-react';
import { useAuth, type AuthModalMode } from '../../context/useAuth';
import { ApiError } from '../../lib/api';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOGIN_TAB_ID = 'auth-tab-login';
const SIGNUP_TAB_ID = 'auth-tab-signup';
const PANEL_ID = 'auth-tabpanel';
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export function AuthModal() {
  const { authModalOpen, authModalMode } = useAuth();

  if (!authModalOpen) {
    return null;
  }

  // Keyed mount resets form state cleanly per open/mode without setState inside useEffect
  return <AuthModalDialog key={authModalMode} initialMode={authModalMode} />;
}

function AuthModalDialog({ initialMode }: { initialMode: AuthModalMode }) {
  const { authModalReason, login, signup, closeAuthModal } = useAuth();

  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const firstInputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const loginTabRef = useRef<HTMLButtonElement | null>(null);
  const signupTabRef = useRef<HTMLButtonElement | null>(null);

  // Move focus inside, trap Tab navigation, lock body scroll, and restore focus on close
  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      if (firstInputRef.current) {
        firstInputRef.current.focus();
      } else {
        dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAuthModal();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !dialogRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogRef.current.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
    };
  }, [closeAuthModal]);

  const switchMode = (nextMode: AuthModalMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setError(null);
    setPassword('');
  };

  const handleTabListKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>
  ) => {
    let nextMode: AuthModalMode | null = null;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      nextMode = mode === 'login' ? 'signup' : 'login';
    } else if (event.key === 'Home') {
      nextMode = 'login';
    } else if (event.key === 'End') {
      nextMode = 'signup';
    }

    if (!nextMode) {
      return;
    }

    event.preventDefault();
    switchMode(nextMode);
    const targetRef = nextMode === 'login' ? loginTabRef : signupTabRef;
    targetRef.current?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (mode === 'signup' && trimmedName.length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (
      mode === 'signup' &&
      new TextEncoder().encode(password).length > 72
    ) {
      setError('Password must be 72 bytes or fewer.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: trimmedEmail, password });
      } else {
        await signup({ name: trimmedName, email: trimmedEmail, password });
      }
      setName('');
      setPassword('');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.error);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stadium-deep/80 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeAuthModal();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="glass-card animate-banner-enter relative w-full max-w-md rounded-2xl p-6 shadow-[0_24px_80px_rgba(2,6,23,0.85)]"
      >
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Close authentication modal"
          className="absolute top-3 right-3 inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-stadium-elevated hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mb-5 pr-8">
          <h2
            id="auth-modal-title"
            className="font-display text-xl font-bold text-white"
          >
            {mode === 'login' ? 'Welcome back' : 'Join Krikbuzz Live'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {mode === 'login'
              ? 'Sign in to submit over predictions and join live fan chat.'
              : 'Create a free fan account to predict overs and climb the leaderboard.'}
          </p>
        </div>

        {authModalReason && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-neon-violet/35 bg-neon-violet/12 px-3 py-2 text-xs font-medium text-neon-violet-bright">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{authModalReason}</span>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Authentication mode"
          onKeyDown={handleTabListKeyDown}
          className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-stadium-border bg-stadium-deep/70 p-1"
        >
          <button
            ref={loginTabRef}
            id={LOGIN_TAB_ID}
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            aria-controls={PANEL_ID}
            tabIndex={mode === 'login' ? 0 : -1}
            onClick={() => switchMode('login')}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-neon-sky/20 text-neon-sky-bright ring-1 ring-neon-sky/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            ref={signupTabRef}
            id={SIGNUP_TAB_ID}
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            aria-controls={PANEL_ID}
            tabIndex={mode === 'signup' ? 0 : -1}
            onClick={() => switchMode('signup')}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-neon-emerald/20 text-neon-emerald-bright ring-1 ring-neon-emerald/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
        </div>

        <div
          id={PANEL_ID}
          role="tabpanel"
          aria-labelledby={mode === 'login' ? LOGIN_TAB_ID : SIGNUP_TAB_ID}
        >
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-neon-crimson/40 bg-neon-crimson/12 px-3.5 py-2.5 text-xs font-medium text-rose-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
          {mode === 'signup' && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="auth-name"
                className="text-xs font-medium text-slate-300"
              >
                Full Name
              </label>
              <input
                ref={firstInputRef}
                id="auth-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                minLength={2}
                maxLength={60}
                required
                disabled={isSubmitting}
                autoComplete="name"
                className="rounded-xl border border-stadium-border bg-stadium-deep/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-neon-sky-bright disabled:opacity-60"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="auth-email"
              className="text-xs font-medium text-slate-300"
            >
              Email
            </label>
            <input
              ref={mode === 'login' ? firstInputRef : undefined}
              id="auth-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="fan@example.com"
              maxLength={254}
              required
              disabled={isSubmitting}
              autoComplete="email"
              className="rounded-xl border border-stadium-border bg-stadium-deep/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-neon-sky-bright disabled:opacity-60"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="auth-password"
              className="text-xs font-medium text-slate-300"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                minLength={mode === 'signup' ? 6 : undefined}
                maxLength={72}
                required
                disabled={isSubmitting}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full rounded-xl border border-stadium-border bg-stadium-deep/80 py-2.5 pr-10 pl-3.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-neon-sky-bright disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 transition-colors hover:text-white"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {mode === 'signup' && (
              <p className="text-[11px] text-slate-400">
                Minimum 6 characters.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald px-4 py-2.5 text-sm font-semibold text-stadium-deep shadow-lg transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {isSubmitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {mode === 'login' ? 'Sign In' : 'Create Fan Account'}
            </span>
          </button>
        </form>

        {mode === 'signup' && (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <Shield className="h-3.5 w-3.5 text-neon-emerald-bright" aria-hidden="true" />
            <span>New accounts always join with the Fan role.</span>
          </p>
        )}
        </div>
      </div>
    </div>
  );
}
