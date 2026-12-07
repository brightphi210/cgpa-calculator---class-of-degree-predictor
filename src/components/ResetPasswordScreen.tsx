import { ArrowRight, Eye, EyeOff, GraduationCap, Loader2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ApiError, updatePassword } from '../lib/api';

interface ResetPasswordScreenProps {
    onDone: () => void;
}

const input =
    'h-12 w-full rounded-xl border border-neutral-800 bg-neutral-900/70 px-4 text-sm text-neutral-50 placeholder:text-neutral-500 outline-none transition focus:border-neutral-600 focus:ring-4 focus:ring-white/5 aria-[invalid=true]:border-red-500/70';
const label = 'mb-2 block text-xs font-medium tracking-wide text-neutral-400';
const fieldError = 'mt-1.5 text-xs font-medium text-red-400';

export function ResetPasswordScreen({ onDone }: ResetPasswordScreenProps) {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [touched, setTouched] = useState<Record<string, boolean>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    // Remove the recovery tokens from the address bar
    useEffect(() => {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }, []);

    const passwordValid = password.length >= 6;
    const confirmValid = password === confirmPassword;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setTouched({ password: true, confirmPassword: true });
        setFormError(null);
        if (!passwordValid || !confirmValid) return;

        setSubmitting(true);
        try {
            await updatePassword(password);
            onDone();
        } catch (err) {
            setFormError(err instanceof ApiError ? err.message : 'Unable to update your password.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-neutral-950 px-4 text-neutral-100 antialiased">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <div className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[120px]" />
            </div>

            <div className="relative w-full max-w-md">
                <div className="mb-6 flex items-center justify-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-emerald-400">
                        <GraduationCap className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-display text-sm font-semibold tracking-tight text-neutral-100">
                        NUC CGPA Planner
                    </span>
                </div>

                <div className="rounded-3xl border border-neutral-800 bg-neutral-900/60 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-8">
                    <h1 className="font-display text-xl font-semibold tracking-tight text-white">
                        Set a new password
                    </h1>
                    <p className="mt-1 text-sm text-neutral-400">
                        Choose a new password for your account.
                    </p>

                    <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="reset-password" className={label}>
                                New password
                            </label>
                            <div className="relative">
                                <input
                                    id="reset-password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    onBlur={() => setTouched((p) => ({ ...p, password: true }))}
                                    placeholder="At least 6 characters"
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
                                <p className={fieldError}>Password must be at least 6 characters.</p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="reset-confirm" className={label}>
                                Confirm new password
                            </label>
                            <input
                                id="reset-confirm"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                onBlur={() => setTouched((p) => ({ ...p, confirmPassword: true }))}
                                placeholder="Re-enter your new password"
                                aria-invalid={touched.confirmPassword && !confirmValid}
                                className={input}
                            />
                            {touched.confirmPassword && !confirmValid && (
                                <p className={fieldError}>Passwords do not match.</p>
                            )}
                        </div>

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
                                    <span>Updating...</span>
                                </>
                            ) : (
                                <>
                                    <span>Update password</span>
                                    <ArrowRight
                                        className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                                        aria-hidden="true"
                                    />
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}