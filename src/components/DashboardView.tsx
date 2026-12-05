import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calculator,
  Layers,
  Medal,
  Plus,
  Sigma,
} from 'lucide-react';
import { useMemo } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildSemesterProgression,
  cumulativeTotals,
  distanceToNextBoundary,
  formatGpa,
} from '../lib/grading';
import type { SemesterWithCourses, ThemeMode } from '../types/academic';
import { DegreeBadge } from './DegreeBadge';

interface DashboardViewProps {
  semesters: SemesterWithCourses[];
  theme: ThemeMode;
  onNavigateToSemesters: (semesterId?: string) => void;
  onNavigateToSolver: () => void;
}

const card =
  'rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900/60';
const muted = 'text-neutral-500 dark:text-neutral-400';

// NUC boundaries shown on the CGPA scale bar
const SCALE_MARKS = [
  { value: 1.5, label: '3rd' },
  { value: 2.4, label: '2:2' },
  { value: 3.5, label: '2:1' },
  { value: 4.5, label: '1st' },
];

export function DashboardView({
  semesters,
  theme,
  onNavigateToSemesters,
  onNavigateToSolver,
}: DashboardViewProps) {
  const totals = useMemo(() => cumulativeTotals(semesters), [semesters]);
  const progression = useMemo(() => buildSemesterProgression(semesters), [semesters]);
  const boundaryInfo = useMemo(
    () => distanceToNextBoundary(totals.roundedCgpa),
    [totals.roundedCgpa],
  );

  const hasCourses = totals.totalUnits > 0;
  const isDark = theme === 'dark';
  const gridColor = isDark ? '#262626' : '#e5e5e5';
  const axisColor = isDark ? '#a3a3a3' : '#737373';

  const totalCourses = progression.reduce((acc, p) => acc + p.courseCount, 0);
  const best = progression.reduce<(typeof progression)[number] | null>(
    (top, p) => (top === null || p.semesterGpa > top.semesterGpa ? p : top),
    null,
  );
  const cgpaPercent = Math.max(0, Math.min(100, (totals.roundedCgpa / 5) * 100));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
            Overview
          </h2>
          <p className={`mt-1 text-sm ${muted}`}>
            {semesters.length} {semesters.length === 1 ? 'semester' : 'semesters'} ·{' '}
            {totalCourses} {totalCourses === 1 ? 'course' : 'courses'} recorded
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateToSemesters()}
          className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 sm:self-auto dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Manage courses</span>
        </button>
      </div>

      {!hasCourses ? (
        /* Empty state: real data only */
        <section className="relative overflow-hidden rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center dark:border-neutral-800 dark:bg-neutral-900/40">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-emerald-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-emerald-400">
            <Calculator className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="font-display mt-5 text-lg font-semibold text-neutral-900 dark:text-white">
            No academic records yet
          </h3>
          <p className={`mx-auto mt-2 max-w-md text-sm leading-relaxed ${muted}`}>
            Add a semester and enter the grades from your result slip. Your CGPA, class of degree and
            progress chart will appear here automatically.
          </p>
          <button
            type="button"
            onClick={() => onNavigateToSemesters()}
            className="mx-auto mt-6 flex min-h-[44px] items-center gap-2 rounded-xl bg-neutral-900 px-5 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add your first semester</span>
          </button>
        </section>
      ) : (
        <>
          {/* Hero: CGPA + scale + next class */}
          <section aria-label="Current standing" className={`${card} p-6 sm:p-8`}>
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <p className={`text-xs font-medium tracking-wide ${muted}`}>Cumulative GPA</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono-num text-6xl font-semibold tracking-tight text-neutral-900 sm:text-7xl dark:text-white">
                    {formatGpa(totals.roundedCgpa)}
                  </span>
                  <span className={`font-mono-num text-base ${muted}`}>/ 5.00</span>
                </div>
                <p className={`font-mono-num mt-2 text-xs ${muted}`}>
                  {totals.totalQp} QP ÷ {totals.totalUnits} units
                </p>
              </div>

              <div className="flex flex-col gap-3 lg:items-end">
                <DegreeBadge classification={totals.degreeClass} size="md" showRange />

                {boundaryInfo.nextClass && boundaryInfo.boundary !== null ? (
                  <button
                    type="button"
                    onClick={onNavigateToSolver}
                    className="group inline-flex items-center gap-2 rounded-lg text-sm text-neutral-600 transition-colors hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
                  >
                    <span>
                      <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                        +{boundaryInfo.distance.toFixed(2)}
                      </span>{' '}
                      to {boundaryInfo.nextClass.shortLabel} ({boundaryInfo.boundary.toFixed(2)})
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                    First Class threshold (4.50) secured
                  </p>
                )}
              </div>
            </div>

            {/* Scale bar */}
            <div className="mt-8">
              <div
                className="relative h-2 rounded-full bg-neutral-100 dark:bg-neutral-800"
                role="img"
                aria-label={`CGPA ${formatGpa(totals.roundedCgpa)} on a 5.00 scale`}
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400"
                  style={{ width: `${cgpaPercent}%` }}
                />
                {SCALE_MARKS.map((m) => (
                  <span
                    key={m.value}
                    aria-hidden="true"
                    className="absolute top-1/2 h-4 w-px -translate-y-1/2 bg-neutral-400/70 dark:bg-neutral-600"
                    style={{ left: `${(m.value / 5) * 100}%` }}
                  />
                ))}
              </div>
              <div className="relative mt-2 h-4 text-[11px] text-neutral-500 dark:text-neutral-500">
                {SCALE_MARKS.map((m) => (
                  <span
                    key={m.value}
                    className="font-mono-num absolute -translate-x-1/2"
                    style={{ left: `${(m.value / 5) * 100}%` }}
                  >
                    {m.label}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Stat tiles */}
          <section
            aria-label="Key academic indicators"
            className="grid grid-cols-2 gap-4 lg:grid-cols-4"
          >
            {[
              { label: 'Total units', value: totals.totalUnits, Icon: Layers },
              { label: 'Quality points', value: totals.totalQp, Icon: Sigma },
              { label: 'Courses taken', value: totalCourses, Icon: BookOpen },
              {
                label: 'Best semester',
                value: best ? formatGpa(best.semesterGpa) : '—',
                Icon: Medal,
                sub: best ? `${best.session} · ${best.term}` : undefined,
              },
            ].map(({ label, value, Icon, sub }) => (
              <div key={label} className={`${card} p-5`}>
                <div className="flex items-center justify-between">
                  <p className={`text-xs font-medium ${muted}`}>{label}</p>
                  <Icon className="h-4 w-4 text-neutral-400 dark:text-neutral-500" aria-hidden="true" />
                </div>
                <p className="font-mono-num mt-3 text-2xl font-semibold text-neutral-900 dark:text-white">
                  {value}
                </p>
                {sub && <p className={`mt-1 text-xs ${muted}`}>{sub}</p>}
              </div>
            ))}
          </section>

          {/* Trajectory chart */}
          <section className={`${card} p-5 sm:p-6`}>
            <div className="mb-5">
              <h3 className="font-display text-base font-semibold text-neutral-900 dark:text-white">
                Performance trajectory
              </h3>
              <p className={`mt-0.5 text-xs ${muted}`}>
                Semester GPA vs cumulative CGPA with NUC class boundaries
              </p>
            </div>

            <div className="h-80 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={progression} margin={{ top: 12, right: 24, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="shortLabel"
                    stroke={axisColor}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: gridColor }}
                  />
                  <YAxis
                    domain={[0, 5]}
                    ticks={[0, 1.5, 2.4, 3.5, 4.5, 5]}
                    stroke={axisColor}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    width={38}
                  />
                  <Tooltip
                    cursor={{ stroke: axisColor, strokeDasharray: '3 3' }}
                    contentStyle={{
                      backgroundColor: isDark ? '#0a0a0a' : '#ffffff',
                      borderColor: isDark ? '#262626' : '#e5e5e5',
                      borderRadius: '0.75rem',
                      color: isDark ? '#fafafa' : '#0a0a0a',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      Number(value).toFixed(2),
                      String(name),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />

                  {[
                    { y: 4.5, label: '1st', color: '#10b981' },
                    { y: 3.5, label: '2:1', color: '#14b8a6' },
                    { y: 2.4, label: '2:2', color: '#38bdf8' },
                    { y: 1.5, label: '3rd', color: '#f59e0b' },
                  ].map((r) => (
                    <ReferenceLine
                      key={r.y}
                      y={r.y}
                      stroke={r.color}
                      strokeOpacity={0.5}
                      strokeDasharray="4 4"
                      label={{
                        value: `${r.y.toFixed(2)} · ${r.label}`,
                        position: 'insideTopRight',
                        fill: r.color,
                        fontSize: 11,
                      }}
                    />
                  ))}

                  <Line
                    type="monotone"
                    dataKey="semesterGpa"
                    name="Semester GPA"
                    stroke={isDark ? '#a3a3a3' : '#525252'}
                    strokeWidth={2}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 5.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeCgpa"
                    name="Cumulative CGPA"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={{ r: 4.5 }}
                    activeDot={{ r: 6.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Breakdown table */}
          <section className={`${card} overflow-hidden`}>
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
              <div>
                <h3 className="font-display text-base font-semibold text-neutral-900 dark:text-white">
                  Semester breakdown
                </h3>
                <p className={`mt-0.5 text-xs ${muted}`}>Select a semester to view or edit its courses</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                    <th className="px-5 py-3">Session &amp; term</th>
                    <th className="px-4 py-3">Level</th>
                    <th className="px-4 py-3 text-right">Courses</th>
                    <th className="px-4 py-3 text-right">Units</th>
                    <th className="px-4 py-3 text-right">QP</th>
                    <th className="px-4 py-3 text-right">GPA</th>
                    <th className="px-4 py-3 text-right">CGPA</th>
                    <th className="w-10 px-3 py-3" aria-hidden="true" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                  {progression.map((row) => (
                    <tr
                      key={row.semesterId}
                      onClick={() => onNavigateToSemesters(row.semesterId)}
                      className="group cursor-pointer transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 font-medium text-neutral-900 dark:text-neutral-100">
                        {row.session} · {row.term} Semester
                      </td>
                      <td className={`whitespace-nowrap px-4 py-3.5 ${muted}`}>{row.level}</td>
                      <td className="font-mono-num px-4 py-3.5 text-right text-neutral-700 dark:text-neutral-300">
                        {row.courseCount}
                      </td>
                      <td className="font-mono-num px-4 py-3.5 text-right text-neutral-700 dark:text-neutral-300">
                        {row.semesterUnits}
                      </td>
                      <td className="font-mono-num px-4 py-3.5 text-right text-neutral-700 dark:text-neutral-300">
                        {row.semesterQp}
                      </td>
                      <td className="font-mono-num px-4 py-3.5 text-right font-medium text-neutral-900 dark:text-neutral-100">
                        {formatGpa(row.semesterGpa)}
                      </td>
                      <td className="font-mono-num px-4 py-3.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatGpa(row.cumulativeCgpa)}
                      </td>
                      <td className="px-3 py-3.5 text-neutral-400 opacity-0 transition-opacity group-hover:opacity-100">
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}