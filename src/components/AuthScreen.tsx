import { ArrowRight, Eye, EyeOff, GraduationCap, Info, Loader2, ShieldCheck } from 'lucide-react';
import React, { useState } from 'react';
import { ApiError, loginUser, registerUser } from '../lib/api';
import type { PublicUser, ThemeMode } from '../types/academic';

interface AuthScreenProps {
  /** Kept for compatibility with App.tsx; the auth screen is always dark. */
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onAuthenticated: (user: PublicUser) => void | Promise<void>;
}

const input =
  'h-12 w-full rounded-xl border border-neutral-800 bg-neutral-900/70 px-4 text-sm text-neutral-50 placeholder:text-neutral-500 outline-none transition focus:border-neutral-600 focus:ring-4 focus:ring-white/5 aria-[invalid=true]:border-red-500/70';
const label = 'mb-2 block text-xs font-medium tracking-wide text-neutral-400';
const fieldError = 'mt-1.5 text-xs font-medium text-red-400';

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const nameValid = fullName.trim().length >= 2;
  const passwordValid = mode === 'login' ? password.length > 0 : password.length >= 6;
  const confirmValid = mode === 'login' || password === confirmPassword;

  const touch = (f: string) => setTouched((p) => ({ ...p, [f]: true }));

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setFormError(null);
    setNotice(null);
    setTouched({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ fullName: true, email: true, password: true, confirmPassword: true });
    setFormError(null);
    setNotice(null);
    if (!emailValid || !passwordValid || (mode === 'register' && (!nameValid || !confirmValid))) {
      return;
    }

    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await loginUser({ email, password })
          : await registerUser({ fullName, email, password });
      await onAuthenticated(user);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'confirm_email') {
        setMode('login');
        setPassword('');
        setConfirmPassword('');
        setTouched({});
        setNotice(err.message);
      } else if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to complete authentication. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-neutral-950 text-neutral-100 antialiased">
      {/* Ambient background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-[360px] w-[360px] rounded-full bg-white/[0.03] blur-[100px]" />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(ellipse at top, black 20%, transparent 70%)',
            WebkitMaskImage: 'radial-gradient(ellipse at top, black 20%, transparent 70%)',
          }}
        />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-4 sm:px-6">
        {/* Brand */}
        <header className="flex items-center gap-3 py-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-emerald-400">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-display text-sm font-semibold tracking-tight text-neutral-100">
            NUC CGPA Planner
          </span>
        </header>

        <main className="grid flex-1 grid-cols-1 items-center gap-10 pb-12 lg:grid-cols-12 lg:gap-16">
          {/* Hero */}
          <section className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-neutral-800 bg-neutral-900/70 px-3 py-1 text-xs font-medium text-neutral-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              NUC 5.00 grading scale
            </span>

            <h1 className="font-display mt-6 text-4xl font-semibold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl">
              Know your class of degree{' '}
              <span className="text-neutral-500">before graduation does.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-400">
              Track every semester, calculate exact CGPA with carry-over support, and model the
              grades you need to land the class you want.
            </p>
          </section>

          {/* Auth card */}
          <section className="lg:col-span-5">
            <div className="rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-8">
              <div className="mb-6">
                <h2 className="font-display text-xl font-semibold tracking-tight text-white">
                  {mode === 'login' ? 'Welcome back' : 'Create your account'}
                </h2>
                <p className="mt-1 text-sm text-neutral-400">
                  {mode === 'login'
                    ? 'Sign in to continue to your workspace.'
                    : 'Start tracking your CGPA in under a minute.'}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Account authentication mode"
                className="grid grid-cols-2 gap-1 rounded-xl border border-neutral-800 bg-neutral-950/70 p-1"
              >
                {(['login', 'register'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchMode(m)}
                    className={`h-10 rounded-lg text-sm font-medium transition ${mode === m
                      ? 'bg-neutral-800 text-white shadow-sm'
                      : 'text-neutral-500 hover:text-neutral-200'
                      }`}
                  >
                    {m === 'login' ? 'Sign in' : 'Sign up'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-fullname" className={label}>
                      Full name
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => touch('fullName')}
                      placeholder="Amina Bello"
                      aria-invalid={touched.fullName && !nameValid}
                      className={input}
                    />
                    {touched.fullName && !nameValid && (
                      <p className={fieldError}>Full name must be at least 2 characters.</p>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className={label}>
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => touch('email')}
                    placeholder="student@university.edu.ng"
                    aria-invalid={touched.email && !emailValid}
                    className={input}
                  />
                  {touched.email && !emailValid && (
                    <p className={fieldError}>Enter a valid email address.</p>
                  )}
                </div>

                <div>
                  <label htmlFor="auth-password" className={label}>
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onBlur={() => touch('password')}
                      placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
                      aria-invalid={touched.password && !passwordValid}
                      className={`${input} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-800 hover:text-neutral-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {touched.password && !passwordValid && (
                    <p className={fieldError}>
                      {mode === 'register'
                        ? 'Password must be at least 6 characters.'
                        : 'Please enter your password.'}
                    </p>
                  )}
                </div>

                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-confirm-password" className={label}>
                      Confirm password
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onBlur={() => touch('confirmPassword')}
                      placeholder="Re-enter your password"
                      aria-invalid={touched.confirmPassword && !confirmValid}
                      className={input}
                    />
                    {touched.confirmPassword && !confirmValid && (
                      <p className={fieldError}>Passwords do not match.</p>
                    )}
                  </div>
                )}

                {notice && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
                  >
                    {notice}
                  </div>
                )}

                {formError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
                  >
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-neutral-950 transition hover:bg-neutral-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/20 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Please wait...</span>
                    </>
                  ) : (
                    <>
                      <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-6 flex items-start gap-2 border-t border-neutral-800 pt-5 text-xs leading-relaxed text-neutral-500">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
                <span>
                  Your records are stored securely in the cloud and are visible only to you.
                </span>
              </p>
            </div>

            <p
              role="note"
              className="mt-4 flex items-start gap-2 px-1 text-xs leading-relaxed text-neutral-500"
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                For personal planning only. Not an official transcript or Senate-approved record.
              </span>
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}