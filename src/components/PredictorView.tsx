import { BookmarkPlus, Play, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ApiError, deleteScenario, saveScenario } from '../lib/api';
import { cumulativeTotals, evaluateProjection, formatGpa } from '../lib/grading';
import {
  btnIconDanger,
  btnPrimary,
  btnSecondary,
  card,
  fieldError,
  inputCls,
  labelCls,
  muted,
  pageTitle,
  sectionTitle,
} from '../lib/UI';
import type { PredictionScenario, SemesterWithCourses, ThemeMode } from '../types/academic';
import { ConfirmDialog } from './ConfirmDialog';
import { DegreeBadge } from './DegreeBadge';
import { useToast } from './Toast';

interface PredictorViewProps {
  userId: string;
  semesters: SemesterWithCourses[];
  scenarios: PredictionScenario[];
  theme: ThemeMode;
  onRefreshScenarios: () => Promise<void>;
}

const BENCHMARK_GPAS = [2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];

export function PredictorView({
  userId,
  semesters,
  scenarios,
  theme,
  onRefreshScenarios,
}: PredictorViewProps) {
  const { showToast } = useToast();
  const baseline = useMemo(() => cumulativeTotals(semesters), [semesters]);

  const [remainingUnits, setRemainingUnits] = useState<number>(30);
  const [assumedGpa, setAssumedGpa] = useState<number>(4.0);
  const [scenarioLabel, setScenarioLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PredictionScenario | null>(null);
  const [deleting, setDeleting] = useState(false);

  const safeUnits =
    Number.isFinite(remainingUnits) && remainingUnits >= 1
      ? Math.min(300, Math.round(remainingUnits))
      : 1;
  const safeAssumedGpa = Number.isFinite(assumedGpa) ? Math.max(0, Math.min(5, Number(assumedGpa))) : 0;

  const projection = useMemo(
    () => evaluateProjection(baseline.totalQp, baseline.totalUnits, safeAssumedGpa, safeUnits),
    [baseline.totalQp, baseline.totalUnits, safeAssumedGpa, safeUnits],
  );

  const comparisonData = useMemo(
    () =>
      BENCHMARK_GPAS.map((gpa) => {
        const res = evaluateProjection(baseline.totalQp, baseline.totalUnits, gpa, safeUnits);
        return {
          label: gpa.toFixed(1),
          projectedCgpa: res.roundedProjectedCgpa,
          classLabel: res.projectedClass.shortLabel,
          isCurrentSelection: Math.abs(gpa - safeAssumedGpa) < 0.05,
        };
      }),
    [baseline.totalQp, baseline.totalUnits, safeUnits, safeAssumedGpa],
  );

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#262626' : '#e5e5e5';
  const axisColor = isDark ? '#a3a3a3' : '#737373';
  const mono = 'font-mono-num';

  const handleSaveScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmed = scenarioLabel.trim();
    if (trimmed.length < 2) {
      setFormError('Enter a descriptive scenario name (at least 2 characters).');
      return;
    }
    setSaving(true);
    try {
      await saveScenario({
        userId,
        label: trimmed,
        remainingUnits: safeUnits,
        assumedGpa: safeAssumedGpa,
        currentQp: baseline.totalQp,
        currentUnits: baseline.totalUnits,
      });
      await onRefreshScenarios();
      setScenarioLabel('');
      showToast('Prediction scenario saved.');
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save scenario.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteScenario = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteScenario(userId, confirmDelete.id);
      await onRefreshScenarios();
      showToast('Scenario deleted.');
      setConfirmDelete(null);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete scenario.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className={pageTitle}>What-if predictor</h2>
        <p className={`mt-1 text-sm ${muted}`}>
          Forecast your graduating CGPA with{' '}
          <span className={mono}>(Qc + Gf × Ur) / (Uc + Ur)</span>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <section className={`${card} p-6 lg:col-span-5`}>
          <div className="mb-5 border-b border-neutral-100 pb-4 dark:border-neutral-800">
            <p className={`text-xs font-medium ${muted}`}>Current baseline</p>
            <p className={`${mono} mt-1 text-sm font-semibold text-neutral-900 dark:text-white`}>
              {baseline.totalUnits} units · {baseline.totalQp} QP · CGPA {formatGpa(baseline.roundedCgpa)}
            </p>
          </div>

          <div className="space-y-5">
            <div>
              <label htmlFor="pred-remaining-units" className={labelCls}>Remaining credit units (Ur)</label>
              <input
                id="pred-remaining-units"
                type="number"
                min={1}
                max={300}
                step={1}
                value={remainingUnits}
                onChange={(e) => setRemainingUnits(Math.max(1, Math.min(300, Number(e.target.value) || 1)))}
                className={`${inputCls} ${mono}`}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="pred-assumed-slider" className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Assumed future GPA (Gf)
                </label>
                <span className={`${mono} text-sm font-semibold text-emerald-600 dark:text-emerald-400`}>
                  {safeAssumedGpa.toFixed(2)} / 5.00
                </span>
              </div>
              <input
                id="pred-assumed-slider"
                type="range"
                min={0}
                max={5}
                step={0.01}
                value={safeAssumedGpa}
                onChange={(e) => setAssumedGpa(Number(e.target.value))}
                className="h-11 w-full cursor-pointer accent-emerald-500"
              />
              <div className={`${mono} flex justify-between text-xs ${muted}`}>
                <span>0.00</span><span>2.40</span><span>3.50</span><span>4.50</span><span>5.00</span>
              </div>
            </div>

            <div>
              <label htmlFor="pred-assumed-input" className={labelCls}>Or enter an exact GPA (0.00–5.00)</label>
              <input
                id="pred-assumed-input"
                type="number"
                min={0}
                max={5}
                step={0.01}
                value={assumedGpa}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) setAssumedGpa(Math.max(0, Math.min(5, val)));
                }}
                className={`${inputCls} ${mono}`}
              />
            </div>

            <form onSubmit={handleSaveScenario} className="border-t border-neutral-200 pt-5 dark:border-neutral-800">
              <label htmlFor="pred-scenario-label" className={labelCls}>Save this scenario</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="pred-scenario-label"
                  type="text"
                  value={scenarioLabel}
                  onChange={(e) => setScenarioLabel(e.target.value)}
                  placeholder="Scenario name"
                  className={`${inputCls} flex-1`}
                />
                <button type="submit" disabled={saving} className={btnPrimary}>
                  <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
              {formError && <p className={fieldError}>{formError}</p>}
            </form>
          </div>
        </section>

        {/* Outcome */}
        <section className="space-y-6 lg:col-span-7">
          <div className={`${card} p-6`}>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className={`text-xs font-medium ${muted}`}>Projected graduating CGPA</p>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className={`${mono} text-5xl font-semibold tracking-tight text-neutral-900 dark:text-white`}>
                    {formatGpa(projection.roundedProjectedCgpa)}
                  </span>
                  <span
                    className={`${mono} text-sm font-semibold ${projection.deltaFromCurrent >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                      }`}
                  >
                    {projection.deltaFromCurrent >= 0 ? '+' : ''}
                    {projection.deltaFromCurrent.toFixed(2)} vs current
                  </span>
                </div>
                <p className={`${mono} mt-2 text-xs ${muted}`}>
                  {baseline.totalUnits + safeUnits} graduation units ({baseline.totalUnits} completed + {safeUnits} remaining)
                </p>
              </div>
              <div className="sm:text-right">
                <p className={`mb-1.5 text-xs font-medium ${muted}`}>Projected class</p>
                <DegreeBadge classification={projection.projectedClass} size="md" showRange />
              </div>
            </div>
          </div>

          <div className={`${card} p-6`}>
            <h3 className={sectionTitle}>Outcome across assumed GPAs</h3>
            <p className={`mb-4 mt-0.5 text-xs ${muted}`}>
              Projected CGPA over {safeUnits} remaining units at benchmark GPA levels
            </p>
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke={axisColor}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: gridColor }}
                    label={{ value: 'Assumed future GPA', position: 'insideBottom', offset: -4, fill: axisColor, fontSize: 11 }}
                  />
                  <YAxis
                    domain={[0, 5]}
                    ticks={[0, 1, 2, 2.4, 3.5, 4.5, 5]}
                    stroke={axisColor}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    width={38}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }}
                    contentStyle={{
                      backgroundColor: '#0a0a0a',
                      borderColor: '#262626',
                      borderRadius: '0.75rem',
                      color: '#ffffff',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: '#ffffff' }}
                    labelStyle={{ color: '#ffffff', fontWeight: 600 }}
                    formatter={(value: unknown, _name: unknown, item: { payload?: { classLabel?: string } }) => [
                      `${Number(value).toFixed(2)} (${item?.payload?.classLabel ?? ''})`,
                      'Projected CGPA',
                    ]}
                    labelFormatter={(label) => `Assumed future GPA: ${label}`}
                  />
                  <ReferenceLine y={4.5} stroke="#10b981" strokeOpacity={0.5} strokeDasharray="4 4" />
                  <ReferenceLine y={3.5} stroke="#14b8a6" strokeOpacity={0.5} strokeDasharray="4 4" />
                  <ReferenceLine y={2.4} stroke="#38bdf8" strokeOpacity={0.5} strokeDasharray="4 4" />
                  <Bar dataKey="projectedCgpa" radius={[8, 8, 0, 0]}>
                    {comparisonData.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={entry.isCurrentSelection ? '#10b981' : isDark ? '#404040' : '#d4d4d4'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      </div>

      {/* Saved scenarios */}
      <section className={`${card} overflow-hidden`}>
        <div className="border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <h3 className={sectionTitle}>Saved scenarios</h3>
          <p className={`mt-0.5 text-xs ${muted}`}>Re-apply a scenario to the simulator or remove old plans</p>
        </div>

        {scenarios.length === 0 ? (
          <div className={`px-5 py-10 text-center text-sm ${muted}`}>
            No scenarios saved yet. Adjust the controls and save one.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {scenarios.map((sc) => (
              <div key={sc.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-neutral-900 dark:text-white">{sc.label}</p>
                  <p className={`${mono} mt-0.5 text-xs ${muted}`}>
                    {sc.remainingUnits} units · GPA {sc.assumedGpa.toFixed(2)} → CGPA{' '}
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {sc.projectedCgpa.toFixed(2)}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRemainingUnits(sc.remainingUnits);
                      setAssumedGpa(sc.assumedGpa);
                      showToast(`Loaded "${sc.label}" into simulator.`, 'info');
                    }}
                    className={`${btnSecondary} text-xs`}
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Apply</span>
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(sc)} aria-label={`Delete scenario ${sc.label}`} className={btnIconDanger}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete saved scenario?"
        description={confirmDelete ? `Remove "${confirmDelete.label}" from your saved scenarios?` : ''}
        confirmLabel="Delete scenario"
        loading={deleting}
        onConfirm={handleDeleteScenario}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}