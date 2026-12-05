import { AlertTriangle, BookmarkPlus, CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ApiError, deleteTarget, saveTarget } from '../lib/api';
import { CLASS_BOUNDARIES, cumulativeTotals, evaluateTarget, formatGpa } from '../lib/grading';
import {
  btnIconDanger,
  btnPrimary,
  card,
  inputCls,
  labelCls,
  muted,
  pageTitle,
  sectionTitle,
  seg,
  segWrap,
} from '../lib/UI';
import type { DegreeTarget, SemesterWithCourses } from '../types/academic';
import { ConfirmDialog } from './ConfirmDialog';
import { DegreeBadge } from './DegreeBadge';
import { useToast } from './Toast';

interface TargetSolverViewProps {
  userId: string;
  semesters: SemesterWithCourses[];
  targets: DegreeTarget[];
  onRefreshTargets: () => Promise<void>;
}

const statusPill = 'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold';

export function TargetSolverView({ userId, semesters, targets, onRefreshTargets }: TargetSolverViewProps) {
  const { showToast } = useToast();
  const baseline = useMemo(() => cumulativeTotals(semesters), [semesters]);

  const [targetMode, setTargetMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('FIRST_CLASS');
  const [customTargetCgpa, setCustomTargetCgpa] = useState<number>(4.5);
  const [remainingUnits, setRemainingUnits] = useState<number>(30);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<DegreeTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const selectedPreset = useMemo(
    () => CLASS_BOUNDARIES.find((b) => b.key === selectedPresetKey) ?? CLASS_BOUNDARIES[0],
    [selectedPresetKey],
  );

  const activeTargetCgpa =
    targetMode === 'preset'
      ? selectedPreset.boundary
      : Math.max(0, Math.min(5, Number(customTargetCgpa) || 0));
  const activeTargetLabel =
    targetMode === 'preset' ? selectedPreset.label : `Custom Target (${activeTargetCgpa.toFixed(2)})`;

  const safeUnits =
    Number.isFinite(remainingUnits) && remainingUnits >= 1 ? Math.min(300, Math.round(remainingUnits)) : 1;

  const evaluation = useMemo(
    () => evaluateTarget(activeTargetCgpa, baseline.totalQp, baseline.totalUnits, safeUnits),
    [activeTargetCgpa, baseline.totalQp, baseline.totalUnits, safeUnits],
  );

  const mono = 'font-mono-num';

  const handleSaveTarget = async () => {
    setSaving(true);
    try {
      await saveTarget({
        userId,
        targetClass: activeTargetLabel,
        targetCgpa: activeTargetCgpa,
        remainingUnits: safeUnits,
        currentQp: baseline.totalQp,
        currentUnits: baseline.totalUnits,
      });
      await onRefreshTargets();
      showToast('Degree target saved.');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to save target.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTarget = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteTarget(userId, confirmDelete.id);
      await onRefreshTargets();
      showToast('Target removed.');
      setConfirmDelete(null);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to remove target.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className={pageTitle}>Target solver</h2>
        <p className={`mt-1 text-sm ${muted}`}>
          The exact GPA needed over your remaining units:{' '}
          <span className={mono}>Greq = (T × (Uc + Ur) − Qc) / Ur</span>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className={`${card} p-6 lg:col-span-5`}>
          <div className="mb-5 border-b border-neutral-100 pb-4 dark:border-neutral-800">
            <p className={`text-xs font-medium ${muted}`}>Current cumulative record</p>
            <p className={`${mono} mt-1 text-sm font-semibold text-neutral-900 dark:text-white`}>
              {baseline.totalUnits} units · {baseline.totalQp} QP · CGPA {formatGpa(baseline.roundedCgpa)}
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <span className={labelCls}>Target mode</span>
              <div className={segWrap}>
                <button type="button" onClick={() => setTargetMode('preset')} className={seg(targetMode === 'preset')}>
                  Degree class
                </button>
                <button type="button" onClick={() => setTargetMode('custom')} className={seg(targetMode === 'custom')}>
                  Custom CGPA
                </button>
              </div>
            </div>

            {targetMode === 'preset' ? (
              <div>
                <label htmlFor="solver-preset-class" className={labelCls}>Target class of degree</label>
                <select
                  id="solver-preset-class"
                  value={selectedPresetKey}
                  onChange={(e) => setSelectedPresetKey(e.target.value)}
                  className={inputCls}
                >
                  {CLASS_BOUNDARIES.map((b) => (
                    <option key={b.key} value={b.key}>{b.label} (≥ {b.boundary.toFixed(2)})</option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="solver-custom-cgpa" className={labelCls}>Target CGPA (0.00–5.00)</label>
                <input
                  id="solver-custom-cgpa"
                  type="number"
                  min={0}
                  max={5}
                  step={0.01}
                  value={customTargetCgpa}
                  onChange={(e) => setCustomTargetCgpa(Number(e.target.value))}
                  className={`${inputCls} ${mono}`}
                />
              </div>
            )}

            <div>
              <label htmlFor="solver-remaining-units" className={labelCls}>Remaining credit units (Ur)</label>
              <input
                id="solver-remaining-units"
                type="number"
                min={1}
                max={300}
                step={1}
                value={remainingUnits}
                onChange={(e) => setRemainingUnits(Math.max(1, Math.min(300, Number(e.target.value) || 1)))}
                className={`${inputCls} ${mono}`}
              />
            </div>

            <button type="button" disabled={saving} onClick={handleSaveTarget} className={`${btnPrimary} w-full`}>
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save target'}</span>
            </button>
          </div>
        </section>

        <section className="space-y-6 lg:col-span-7">
          <div className={`${card} p-6`}>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className={`text-xs font-medium ${muted}`}>Required future average GPA</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className={`${mono} text-5xl font-semibold tracking-tight text-neutral-900 dark:text-white`}>
                    {evaluation.isAlreadySecured ? '0.00' : evaluation.roundedRequiredGpa.toFixed(2)}
                  </span>
                  <span className={`${mono} text-sm ${muted}`}>/ 5.00</span>
                </div>
                <p className={`mt-2 text-xs ${muted}`}>
                  Target <span className="font-semibold text-neutral-700 dark:text-neutral-200">{activeTargetLabel}</span>{' '}
                  (<span className={mono}>{activeTargetCgpa.toFixed(2)}</span>) over{' '}
                  <span className={mono}>{safeUnits}</span> units
                </p>
              </div>

              <div>
                {evaluation.status === 'SECURED' && (
                  <span className={`${statusPill} border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300`}>
                    <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Target secured</span>
                  </span>
                )}
                {evaluation.status === 'FEASIBLE' && (
                  <span className={`${statusPill} border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300`}>
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Feasible</span>
                  </span>
                )}
                {evaluation.status === 'UNREACHABLE' && (
                  <span className={`${statusPill} border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300`}>
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Unreachable</span>
                  </span>
                )}
              </div>
            </div>

            <div
              role={evaluation.isUnreachable ? 'alert' : 'status'}
              className={`mt-5 rounded-xl border p-4 text-sm leading-relaxed ${evaluation.isUnreachable
                ? 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200'
                : 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-950/50 dark:text-neutral-300'
                }`}
            >
              {evaluation.advisoryMessage}
            </div>

            <div className="mt-5 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-neutral-950/50">
              <div>
                <p className={`text-xs font-medium ${muted}`}>Maximum possible CGPA (Gf = 5.00 over {safeUnits} units)</p>
                <p className={`${mono} mt-1 text-lg font-semibold text-neutral-900 dark:text-white`}>
                  {formatGpa(evaluation.maxAttainableCgpa)} / 5.00
                </p>
              </div>
              <DegreeBadge classification={evaluation.maxAttainableClass} size="sm" showRange />
            </div>
          </div>

          <div className={`${card} overflow-hidden`}>
            <div className="border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
              <h3 className={sectionTitle}>Saved targets</h3>
            </div>

            {targets.length === 0 ? (
              <div className={`px-5 py-10 text-center text-sm ${muted}`}>
                No targets saved yet. Pick a class and save it.
              </div>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {targets.map((tgt) => {
                  const unreachable = tgt.requiredGpa > 5;
                  const secured = tgt.requiredGpa <= 0;
                  return (
                    <div key={tgt.id} className="flex items-center justify-between gap-3 px-5 py-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-neutral-900 dark:text-white">
                          {tgt.targetClass}{' '}
                          <span className={`${mono} text-xs font-normal ${muted}`}>({tgt.targetCgpa.toFixed(2)})</span>
                        </p>
                        <p className={`${mono} mt-0.5 text-xs ${muted}`}>
                          {tgt.remainingUnits} units left · Required GPA{' '}
                          <span className={`font-semibold ${unreachable ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            {secured ? '0.00 (secured)' : tgt.requiredGpa.toFixed(2)}
                            {unreachable ? ' (unreachable)' : ''}
                          </span>
                        </p>
                      </div>
                      <button type="button" onClick={() => setConfirmDelete(tgt)} aria-label={`Delete target ${tgt.targetClass}`} className={btnIconDanger}>
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Remove saved target?"
        description={confirmDelete ? `Delete "${confirmDelete.targetClass}" from your saved targets?` : ''}
        confirmLabel="Remove target"
        loading={deleting}
        onConfirm={handleDeleteTarget}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}