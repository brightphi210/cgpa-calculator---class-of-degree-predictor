import { AlertTriangle, Award, CheckCircle2, MinusCircle, XCircle } from 'lucide-react';
import type { DegreeClassKey, DegreeClassification } from '../types/academic';

interface DegreeBadgeProps {
  classification: DegreeClassification;
  size?: 'sm' | 'md';
  showRange?: boolean;
}

const BADGE_CONFIG: Record<DegreeClassKey, { classes: string; Icon: typeof Award }> = {
  FIRST_CLASS: {
    classes:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    Icon: Award,
  },
  SECOND_UPPER: {
    classes: 'border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300',
    Icon: CheckCircle2,
  },
  SECOND_LOWER: {
    classes: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    Icon: CheckCircle2,
  },
  THIRD_CLASS: {
    classes: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  PASS: {
    classes: 'border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300',
    Icon: MinusCircle,
  },
  FAIL: {
    classes: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
    Icon: XCircle,
  },
};

export function DegreeBadge({ classification, size = 'md', showRange = false }: DegreeBadgeProps) {
  const { classes, Icon } = BADGE_CONFIG[classification.key];
  const padding = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm';

  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border font-semibold leading-snug ${padding} ${classes}`}
    >
      <Icon className={size === 'sm' ? 'h-3.5 w-3.5 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
      <span className="min-w-0 break-words">{classification.shortLabel}</span>
      {showRange && (
        <span className="font-mono-num shrink-0 opacity-70">({classification.rangeLabel})</span>
      )}
    </span>
  );
}