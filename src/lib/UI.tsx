/** Shared Tailwind class tokens so every page uses the same sleek neutral look. */
export const card =
    'rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900/60';
export const muted = 'text-neutral-500 dark:text-neutral-400';
export const pageTitle =
    'font-display text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white';
export const sectionTitle =
    'font-display text-base font-semibold text-neutral-900 dark:text-white';
export const labelCls = 'mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-400';
export const inputCls =
    'min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-500 focus:ring-4 focus:ring-neutral-900/5 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-50 dark:placeholder:text-neutral-500 dark:focus:border-neutral-600 dark:focus:ring-white/5';
const btnBase =
    'inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60';
export const btnPrimary = `${btnBase} bg-neutral-900 text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200`;
export const btnSecondary = `${btnBase} border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800`;
export const btnDanger = `${btnBase} bg-red-600 text-white hover:bg-red-700 dark:hover:bg-red-500`;
export const btnIcon =
    'flex h-11 w-11 items-center justify-center rounded-xl text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-white';
export const btnIconDanger =
    'flex h-11 w-11 items-center justify-center rounded-xl text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40';
export const errorBox =
    'rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200';
export const fieldError = 'mt-1.5 text-xs font-medium text-red-600 dark:text-red-400';
export const seg = (active: boolean) =>
    `min-h-[40px] rounded-lg text-sm font-medium transition ${active
        ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-800 dark:text-white'
        : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200'
    }`;
export const segWrap =
    'grid grid-cols-2 gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1 dark:border-neutral-800 dark:bg-neutral-950/70';