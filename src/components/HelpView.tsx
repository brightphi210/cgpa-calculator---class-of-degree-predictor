import { DEGREE_CLASSES, GRADE_POINTS, LETTER_GRADES } from '../lib/grading';
import { card, muted, pageTitle, sectionTitle } from '../lib/UI';
import { DisclaimerBanner } from './DisclaimerBanner';

const mono = 'font-mono-num';

export function HelpView() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className={pageTitle}>Grading guide</h2>
        <p className={`mt-1 text-sm ${muted}`}>
          How the NUC 5.00 scale computes GPA, CGPA, degree classes and graduation targets.
        </p>
      </div>

      <DisclaimerBanner />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className={`${card} p-6`}>
          <h3 className={sectionTitle}>1. Grade point scale</h3>
          <p className={`mt-1 text-sm ${muted}`}>
            Each letter grade maps to a fixed grade point. Quality points (QP) for a course equal{' '}
            <span className={`${mono} font-semibold text-neutral-900 dark:text-white`}>
              credit unit × grade point
            </span>
            .
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={`border-b border-neutral-200 text-xs font-medium dark:border-neutral-800 ${muted}`}>
                  <th className="py-2 pr-4">Grade</th>
                  <th className="py-2 pr-4 text-right">Grade point</th>
                  <th className="py-2 text-right">QP for a 3-unit course</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {LETTER_GRADES.map((g) => (
                  <tr key={g}>
                    <td className={`${mono} py-2 pr-4 font-semibold text-neutral-900 dark:text-white`}>{g}</td>
                    <td className={`${mono} py-2 pr-4 text-right text-neutral-700 dark:text-neutral-300`}>{GRADE_POINTS[g]}</td>
                    <td className={`${mono} py-2 text-right text-neutral-700 dark:text-neutral-300`}>{3 * GRADE_POINTS[g]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`${card} p-6`}>
          <h3 className={sectionTitle}>2. Class of degree</h3>
          <p className={`mt-1 text-sm ${muted}`}>
            Classification is applied after rounding your exact CGPA half-up to 2 decimal places, so{' '}
            <span className={mono}>3.49</span> is 2:2 and <span className={mono}>3.50</span> is 2:1.
          </p>
          <div className="mt-4 divide-y divide-neutral-100 dark:divide-neutral-800">
            {DEGREE_CLASSES.map((c) => (
              <div key={c.key} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium text-neutral-800 dark:text-neutral-200">{c.label}</span>
                <span className={`${mono} text-xs font-semibold ${muted}`}>{c.rangeLabel}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className={`${card} p-6`}>
        <h3 className={sectionTitle}>3. How GPA and CGPA are computed</h3>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950/50">
            <p className={`text-xs font-medium ${muted}`}>Semester GPA</p>
            <p className={`${mono} mt-2 text-sm font-semibold text-neutral-900 dark:text-white`}>
              GPA = Σ QP ÷ Σ credit units (that semester)
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950/50">
            <p className={`text-xs font-medium ${muted}`}>Cumulative GPA</p>
            <p className={`${mono} mt-2 text-sm font-semibold text-neutral-900 dark:text-white`}>
              CGPA = Σ QP ÷ Σ credit units (all semesters)
            </p>
          </div>
        </div>
        <p className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm leading-relaxed text-emerald-800 dark:text-emerald-200">
          CGPA is <strong>never</strong> the simple average of semester GPAs. Semesters carry
          different numbers of credit units, so each course is weighted by its units across the whole
          record.
        </p>
      </section>

      <section className={`${card} p-6`}>
        <h3 className={sectionTitle}>4. Carry-overs, retakes and predictions</h3>
        <div className={`mt-3 space-y-3 text-sm leading-relaxed ${muted}`}>
          <p>
            <strong className="text-neutral-900 dark:text-white">Carry-over courses.</strong> If you
            fail a course (F = 0 QP) and retake it later, both attempts stay on your record and count
            toward cumulative units and quality points. Enter the same course code in the semester you
            retook it.
          </p>
          <p>
            <strong className="text-neutral-900 dark:text-white">What-if projection.</strong>{' '}
            <span className={mono}>Projected CGPA = (Qc + Gf × Ur) / (Uc + Ur)</span> simulates your
            final CGPA if you average a GPA of <span className={mono}>Gf</span> over{' '}
            <span className={mono}>Ur</span> remaining units.
          </p>
          <p>
            <strong className="text-neutral-900 dark:text-white">Target solver.</strong>{' '}
            <span className={mono}>Required GPA = (T × (Uc + Ur) − Qc) / Ur</span> gives the minimum
            average GPA needed to finish with target CGPA <span className={mono}>T</span>. If it
            exceeds <span className={mono}>5.00</span>, the target is unreachable and the highest
            attainable class is shown instead.
          </p>
        </div>
      </section>
    </div>
  );
}