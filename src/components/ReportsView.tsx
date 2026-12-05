import { Download, Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildSemesterProgression,
  courseQualityPoints,
  cumulativeTotals,
  formatGpa,
  gradePoint,
  semesterTotals,
} from '../lib/grading';
import { downloadAcademicReportPdf } from '../lib/pdfReport';
import { btnPrimary, btnSecondary, muted, pageTitle, sectionTitle } from '../lib/UI';
import type { PublicUser, SemesterWithCourses } from '../types/academic';
import { DegreeBadge } from './DegreeBadge';
import { DisclaimerBanner } from './DisclaimerBanner';
import { useToast } from './Toast';

interface ReportsViewProps {
  user: PublicUser;
  semesters: SemesterWithCourses[];
}

export function ReportsView({ user, semesters }: ReportsViewProps) {
  const { showToast } = useToast();
  const [exportingPdf, setExportingPdf] = useState(false);

  const totals = useMemo(() => cumulativeTotals(semesters), [semesters]);
  const progression = useMemo(() => buildSemesterProgression(semesters), [semesters]);

  const generatedDate = new Date().toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const handleExportPdf = () => {
    setExportingPdf(true);
    try {
      const filename = downloadAcademicReportPdf(user, semesters);
      showToast(`Exported ${filename}`);
    } catch {
      showToast('Could not generate PDF report. Please try again.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const mono = 'font-mono-num';

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className={pageTitle}>Reports</h2>
          <p className={`mt-1 text-sm ${muted}`}>Export or print your full academic summary.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={() => window.print()} className={btnSecondary}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print</span>
          </button>
          <button type="button" disabled={exportingPdf} onClick={handleExportPdf} className={btnPrimary}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exportingPdf ? 'Generating...' : 'Export PDF'}</span>
          </button>
        </div>
      </div>

      <article className="print-surface rounded-2xl border border-neutral-200 bg-white p-6 sm:p-10 dark:border-neutral-800 dark:bg-neutral-900/60">
        <header className="border-b border-neutral-200 pb-6 dark:border-neutral-800">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                NUC 5.00 academic planning report
              </p>
              <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white">
                {user.fullName}
              </h1>
              <p className={`mt-1 text-sm ${muted}`}>
                {user.email} · Generated {generatedDate}
              </p>
            </div>
            <div className="flex flex-col items-start sm:items-end">
              <p className={`text-xs font-medium ${muted}`}>Cumulative GPA</p>
              <p className={`${mono} text-4xl font-semibold tracking-tight text-neutral-900 dark:text-white`}>
                {formatGpa(totals.roundedCgpa)}
                <span className={`ml-1 text-sm font-normal ${muted}`}>/ 5.00</span>
              </p>
              <div className="mt-2">
                <DegreeBadge classification={totals.degreeClass} size="sm" showRange />
              </div>
            </div>
          </div>
          <div className="mt-6">
            <DisclaimerBanner compact />
          </div>
        </header>

        <section className="print-surface mt-6 grid grid-cols-2 gap-5 rounded-xl border border-neutral-200 bg-neutral-50 p-5 sm:grid-cols-4 dark:border-neutral-800 dark:bg-neutral-950/50">
          {[
            { label: 'Semesters', value: semesters.length },
            { label: 'Total units (Uc)', value: totals.totalUnits },
            { label: 'Quality points (Qc)', value: totals.totalQp },
            { label: 'Standing', value: totals.degreeClass.shortLabel },
          ].map((s) => (
            <div key={s.label}>
              <p className={`text-xs ${muted}`}>{s.label}</p>
              <p className={`${mono} mt-1 text-lg font-semibold text-neutral-900 dark:text-white`}>{s.value}</p>
            </div>
          ))}
        </section>

        {semesters.length === 0 ? (
          <div className={`py-16 text-center text-sm ${muted}`}>
            No semesters recorded yet. Add courses to generate a complete summary.
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            {progression.length > 0 && (
              <section className="print-break-inside-avoid">
                <h2 className={`${sectionTitle} mb-3`}>GPA &amp; CGPA progression</h2>
                <div className="print-surface h-64 w-full min-w-0 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progression} margin={{ top: 10, right: 20, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d4" vertical={false} />
                      <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: '#525252' }} tickLine={false} />
                      <YAxis
                        domain={[0, 5]}
                        ticks={[0, 1.5, 2.4, 3.5, 4.5, 5]}
                        tick={{ fontSize: 11, fill: '#525252' }}
                        tickLine={false}
                        axisLine={false}
                        width={34}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <ReferenceLine y={4.5} stroke="#059669" strokeDasharray="4 4" />
                      <ReferenceLine y={3.5} stroke="#0d9488" strokeDasharray="4 4" />
                      <ReferenceLine y={2.4} stroke="#0284c7" strokeDasharray="4 4" />
                      <Line type="monotone" dataKey="semesterGpa" name="Semester GPA" stroke="#737373" strokeWidth={2} isAnimationActive={false} />
                      <Line type="monotone" dataKey="cumulativeCgpa" name="Cumulative CGPA" stroke="#059669" strokeWidth={2.5} isAnimationActive={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            <section className="space-y-5">
              {semesters.map((sem) => {
                const semStats = semesterTotals(sem.courses);
                return (
                  <div
                    key={sem.id}
                    className="print-break-inside-avoid print-surface overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-950/50">
                      <h3 className="font-display text-sm font-semibold text-neutral-900 dark:text-white">
                        {sem.session} · {sem.level} · {sem.term} Semester
                      </h3>
                      <span className={`${mono} text-xs font-medium ${muted}`}>
                        {semStats.totalUnits} units · {semStats.totalQp} QP · GPA {formatGpa(semStats.roundedGpa)}
                      </span>
                    </div>

                    {sem.courses.length === 0 ? (
                      <p className={`px-4 py-4 text-xs ${muted}`}>No courses registered for this semester.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs sm:text-sm">
                          <thead>
                            <tr className={`border-b border-neutral-200 text-xs font-medium dark:border-neutral-800 ${muted}`}>
                              <th className="px-4 py-2.5">Code</th>
                              <th className="px-4 py-2.5">Title</th>
                              <th className="px-4 py-2.5 text-right">Units</th>
                              <th className="px-4 py-2.5 text-right">Grade</th>
                              <th className="px-4 py-2.5 text-right">GP</th>
                              <th className="px-4 py-2.5 text-right">QP</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                            {sem.courses.map((c) => (
                              <tr key={c.id}>
                                <td className={`${mono} whitespace-nowrap px-4 py-2 font-semibold text-neutral-900 dark:text-white`}>{c.courseCode}</td>
                                <td className="px-4 py-2 text-neutral-700 dark:text-neutral-300">{c.courseTitle}</td>
                                <td className={`${mono} px-4 py-2 text-right text-neutral-700 dark:text-neutral-300`}>{c.creditUnit}</td>
                                <td className={`${mono} px-4 py-2 text-right font-semibold text-neutral-900 dark:text-white`}>{c.grade}</td>
                                <td className={`${mono} px-4 py-2 text-right ${muted}`}>{gradePoint(c.grade)}</td>
                                <td className={`${mono} px-4 py-2 text-right font-semibold text-neutral-900 dark:text-white`}>
                                  {courseQualityPoints(c.creditUnit, c.grade)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          </div>
        )}
      </article>
    </div>
  );
}