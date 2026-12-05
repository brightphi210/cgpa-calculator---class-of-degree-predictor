import { Info } from 'lucide-react';

export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      className={`print-surface flex items-start gap-2.5 rounded-xl border border-neutral-200 bg-neutral-100/70 text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-400 ${compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm'
        }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
      <p className="leading-relaxed">
        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
          For personal planning only.
        </span>{' '}
        Based on the NUC 5.00 grading scale. Not an official transcript or Senate-approved record.
      </p>
    </div>
  );
}