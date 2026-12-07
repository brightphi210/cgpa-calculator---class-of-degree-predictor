import { BookOpen, Edit2, FolderPlus, Plus, Repeat, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { ApiError, deleteCourse, deleteSemester, saveCourse, saveSemester } from '../lib/api';
import {
  ACADEMIC_LEVELS,
  LETTER_GRADES,
  SEMESTER_TERMS,
  courseQualityPoints,
  cumulativeTotals,
  formatGpa,
  gradePoint,
  isValidCourseCode,
  isValidSession,
  normalizeCourseCode,
  semesterTotals,
} from '../lib/grading';
import {
  btnIcon,
  btnIconDanger,
  btnPrimary,
  btnSecondary,
  card,
  errorBox,
  fieldError,
  inputCls,
  labelCls,
  muted,
  pageTitle,
  sectionTitle,
} from '../lib/UI';
import type {
  AcademicLevel,
  Course,
  LetterGrade,
  SemesterTerm,
  SemesterWithCourses,
} from '../types/academic';
import { ConfirmDialog } from './ConfirmDialog';
import { DegreeBadge } from './DegreeBadge';
import { useToast } from './Toast';

interface SemestersViewProps {
  userId: string;
  semesters: SemesterWithCourses[];
  selectedSemesterId: string | null;
  onSelectSemester: (semesterId: string | null) => void;
  onRefresh: () => Promise<void>;
}

/** Nigerian academic sessions start around September: Dec 2026 -> 2026/2027. */
function currentSession(): string {
  const now = new Date();
  const start = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}/${start + 1}`;
}

/** Session choices: next session down to 9 sessions back, plus the value being edited. */
function sessionOptions(selected?: string): string[] {
  const now = new Date();
  const start = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const list: string[] = [];
  for (let y = start + 1; y >= start - 9; y--) list.push(`${y}/${y + 1}`);
  if (selected && !list.includes(selected)) list.push(selected);
  return list.sort((a, b) => b.localeCompare(a));
}

export function SemestersView({
  userId,
  semesters,
  selectedSemesterId,
  onSelectSemester,
  onRefresh,
}: SemestersViewProps) {
  const { showToast } = useToast();

  const [semModalOpen, setSemModalOpen] = useState(false);
  const [editingSemesterId, setEditingSemesterId] = useState<string | null>(null);
  const [semSession, setSemSession] = useState(currentSession());
  const [semLevel, setSemLevel] = useState<AcademicLevel>('100L');
  const [semTerm, setSemTerm] = useState<SemesterTerm>('1st');
  const [semError, setSemError] = useState<string | null>(null);
  const [semSaving, setSemSaving] = useState(false);

  const [courseFormSemesterId, setCourseFormSemesterId] = useState<string | null>(null);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [creditUnit, setCreditUnit] = useState<number>(3);
  const [grade, setGrade] = useState<LetterGrade>('A');
  const [courseTouched, setCourseTouched] = useState<Record<string, boolean>>({});
  const [courseError, setCourseError] = useState<string | null>(null);
  const [courseSaving, setCourseSaving] = useState(false);

  const [confirmDeleteSem, setConfirmDeleteSem] = useState<SemesterWithCourses | null>(null);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState<{
    semesterLabel: string;
    course: Course;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const summary = useMemo(() => cumulativeTotals(semesters), [semesters]);
  const sessionChoices = useMemo(() => sessionOptions(semSession), [semSession]);

  const courseCodeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sem of semesters) {
      for (const c of sem.courses) {
        const norm = normalizeCourseCode(c.courseCode);
        counts.set(norm, (counts.get(norm) ?? 0) + 1);
      }
    }
    return counts;
  }, [semesters]);

  const openNewSemesterModal = () => {
    setEditingSemesterId(null);
    setSemSession(currentSession());
    setSemLevel('100L');
    setSemTerm('1st');
    setSemError(null);
    setSemModalOpen(true);
  };

  const openEditSemesterModal = (sem: SemesterWithCourses) => {
    setEditingSemesterId(sem.id);
    setSemSession(sem.session);
    setSemLevel(sem.level);
    setSemTerm(sem.term);
    setSemError(null);
    setSemModalOpen(true);
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setSemError(null);
    if (!isValidSession(semSession)) {
      setSemError('Session must use YYYY/YYYY format with consecutive years (e.g. 2026/2027).');
      return;
    }
    setSemSaving(true);
    try {
      const saved = await saveSemester({
        id: editingSemesterId ?? undefined,
        userId,
        session: semSession,
        level: semLevel,
        term: semTerm,
      });
      await onRefresh();
      onSelectSemester(saved.id);
      setSemModalOpen(false);
      showToast(editingSemesterId ? 'Semester updated.' : 'Semester created.');
    } catch (err) {
      setSemError(err instanceof ApiError ? err.message : 'Unable to save semester.');
    } finally {
      setSemSaving(false);
    }
  };

  const openNewCourseForm = (semesterId: string) => {
    setCourseFormSemesterId(semesterId);
    setEditingCourseId(null);
    setCourseCode('');
    setCourseTitle('');
    setCreditUnit(3);
    setGrade('A');
    setCourseTouched({});
    setCourseError(null);
  };

  const openEditCourseForm = (semesterId: string, course: Course) => {
    setCourseFormSemesterId(semesterId);
    setEditingCourseId(course.id);
    setCourseCode(course.courseCode);
    setCourseTitle(course.courseTitle);
    setCreditUnit(course.creditUnit);
    setGrade(course.grade);
    setCourseTouched({});
    setCourseError(null);
  };

  const closeCourseForm = () => {
    setCourseFormSemesterId(null);
    setEditingCourseId(null);
    setCourseError(null);
  };

  const codeValid = isValidCourseCode(courseCode);
  const titleValid = courseTitle.trim().length >= 2;
  const unitValid = Number.isInteger(creditUnit) && creditUnit >= 1 && creditUnit <= 6;

  const isPotentialCarryOver = useMemo(() => {
    if (!courseFormSemesterId || !codeValid) return false;
    const norm = normalizeCourseCode(courseCode);
    return semesters.some(
      (s) =>
        s.id !== courseFormSemesterId &&
        s.courses.some((c) => normalizeCourseCode(c.courseCode) === norm),
    );
  }, [courseFormSemesterId, codeValid, courseCode, semesters]);

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseFormSemesterId) return;
    setCourseTouched({ courseCode: true, courseTitle: true, creditUnit: true });
    setCourseError(null);
    if (!codeValid || !titleValid || !unitValid) return;

    setCourseSaving(true);
    try {
      await saveCourse(userId, {
        id: editingCourseId ?? undefined,
        semesterId: courseFormSemesterId,
        courseCode,
        courseTitle,
        creditUnit,
        grade,
      });
      await onRefresh();
      closeCourseForm();
      showToast(editingCourseId ? 'Course updated.' : 'Course added.');
    } catch (err) {
      setCourseError(err instanceof ApiError ? err.message : 'Unable to save course.');
    } finally {
      setCourseSaving(false);
    }
  };

  const handleConfirmDeleteSemester = async () => {
    if (!confirmDeleteSem) return;
    setDeleting(true);
    try {
      await deleteSemester(userId, confirmDeleteSem.id);
      if (selectedSemesterId === confirmDeleteSem.id) onSelectSemester(null);
      await onRefresh();
      showToast(`${confirmDeleteSem.session} (${confirmDeleteSem.term} Semester) deleted.`);
      setConfirmDeleteSem(null);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete semester.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmDeleteCourse = async () => {
    if (!confirmDeleteCourse) return;
    setDeleting(true);
    try {
      await deleteCourse(userId, confirmDeleteCourse.course.id);
      await onRefresh();
      showToast(`${confirmDeleteCourse.course.courseCode} removed.`);
      setConfirmDeleteCourse(null);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete course.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const mono = 'font-mono-num';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className={pageTitle}>Semesters &amp; courses</h2>
          <p className={`mt-1 text-sm ${muted}`}>Enter grades straight from your result slip.</p>
        </div>
        <button type="button" onClick={openNewSemesterModal} className={`${btnPrimary} self-start sm:self-auto`}>
          <FolderPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add semester</span>
        </button>
      </div>

      {/* Live totals */}
      <section className={`${card} grid grid-cols-2 gap-5 p-5 sm:grid-cols-4`}>
        <div>
          <p className={`text-xs font-medium ${muted}`}>Cumulative CGPA</p>
          <p className={`${mono} mt-1 text-2xl font-semibold text-neutral-900 dark:text-white`}>
            {formatGpa(summary.roundedCgpa)}
            <span className={`ml-1 text-sm font-normal ${muted}`}>/ 5.00</span>
          </p>
        </div>
        <div>
          <p className={`text-xs font-medium ${muted}`}>Total units</p>
          <p className={`${mono} mt-1 text-2xl font-semibold text-neutral-900 dark:text-white`}>
            {summary.totalUnits}
          </p>
        </div>
        <div>
          <p className={`text-xs font-medium ${muted}`}>Quality points</p>
          <p className={`${mono} mt-1 text-2xl font-semibold text-neutral-900 dark:text-white`}>
            {summary.totalQp}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <p className={`mb-1.5 text-xs font-medium ${muted}`}>Class of degree</p>
          <DegreeBadge classification={summary.degreeClass} size="sm" />
        </div>
      </section>

      {semesters.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center dark:border-neutral-800 dark:bg-neutral-900/40">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-emerald-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-emerald-400">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="font-display mt-5 text-lg font-semibold text-neutral-900 dark:text-white">
            No semesters recorded yet
          </h3>
          <p className={`mx-auto mt-2 max-w-md text-sm leading-relaxed ${muted}`}>
            Create your first semester, then add the courses and grades from your result slip.
          </p>
          <button type="button" onClick={openNewSemesterModal} className={`${btnPrimary} mx-auto mt-6`}>
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            <span>Add first semester</span>
          </button>
        </section>
      ) : (
        <div className="space-y-5">
          {semesters.map((sem) => {
            const semStats = semesterTotals(sem.courses);
            const isHighlighted = selectedSemesterId === sem.id;
            const isEditingCoursesHere = courseFormSemesterId === sem.id;

            return (
              <section
                key={sem.id}
                id={`semester-${sem.id}`}
                className={`overflow-hidden rounded-2xl border bg-white transition-colors dark:bg-neutral-900/60 ${isHighlighted
                  ? 'border-emerald-500/60'
                  : 'border-neutral-200 dark:border-neutral-800'
                  }`}
              >
                <div className="flex flex-col gap-3 border-b border-neutral-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className={sectionTitle}>{sem.session}</span>
                      <span className={muted} aria-hidden="true">·</span>
                      <span className={muted}>{sem.level}</span>
                      <span className={muted} aria-hidden="true">·</span>
                      <span className={muted}>{sem.term} Semester</span>
                    </div>
                    <p className={`${mono} mt-1 text-xs ${muted}`}>
                      {sem.courses.length} {sem.courses.length === 1 ? 'course' : 'courses'} ·{' '}
                      {semStats.totalUnits} units · {semStats.totalQp} QP ·{' '}
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        GPA {formatGpa(semStats.roundedGpa)}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button type="button" onClick={() => openNewCourseForm(sem.id)} className={`${btnPrimary} text-xs`}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add course</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSemesterModal(sem)}
                      aria-label={`Edit ${sem.session} ${sem.term} semester`}
                      className={btnIcon}
                    >
                      <Edit2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSem(sem)}
                      aria-label={`Delete ${sem.session} ${sem.term} semester`}
                      className={btnIconDanger}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isEditingCoursesHere && (
                  <form
                    onSubmit={handleSaveCourse}
                    noValidate
                    className="border-b border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950/50"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">
                        {editingCourseId ? 'Edit course' : 'Add course'}
                      </h3>
                      <span className={`${mono} text-xs ${muted}`}>
                        QP:{' '}
                        {unitValid
                          ? `${creditUnit} × ${gradePoint(grade)} = ${courseQualityPoints(creditUnit, grade)}`
                          : '—'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
                      <div className="lg:col-span-3">
                        <label htmlFor={`code-${sem.id}`} className={labelCls}>Course code</label>
                        <input
                          id={`code-${sem.id}`}
                          type="text"
                          value={courseCode}
                          onChange={(e) => setCourseCode(e.target.value)}
                          onBlur={() => setCourseTouched((p) => ({ ...p, courseCode: true }))}
                          placeholder="e.g. CSC 201"
                          className={`${inputCls} uppercase placeholder:normal-case`}
                        />
                        {courseTouched.courseCode && !codeValid && (
                          <p className={fieldError}>Use format like CSC 201 or MTH101.</p>
                        )}
                      </div>
                      <div className="lg:col-span-5">
                        <label htmlFor={`title-${sem.id}`} className={labelCls}>Course title</label>
                        <input
                          id={`title-${sem.id}`}
                          type="text"
                          value={courseTitle}
                          onChange={(e) => setCourseTitle(e.target.value)}
                          onBlur={() => setCourseTouched((p) => ({ ...p, courseTitle: true }))}
                          placeholder="Course title"
                          className={inputCls}
                        />
                        {courseTouched.courseTitle && !titleValid && (
                          <p className={fieldError}>Course title must be at least 2 characters.</p>
                        )}
                      </div>
                      <div className="lg:col-span-2">
                        <label htmlFor={`unit-${sem.id}`} className={labelCls}>Credit unit</label>
                        <select
                          id={`unit-${sem.id}`}
                          value={creditUnit}
                          onChange={(e) => setCreditUnit(Number(e.target.value))}
                          className={inputCls}
                        >
                          {[1, 2, 3, 4, 5, 6].map((u) => (
                            <option key={u} value={u}>{u} {u === 1 ? 'Unit' : 'Units'}</option>
                          ))}
                        </select>
                      </div>
                      <div className="lg:col-span-2">
                        <label htmlFor={`grade-${sem.id}`} className={labelCls}>Grade</label>
                        <select
                          id={`grade-${sem.id}`}
                          value={grade}
                          onChange={(e) => setGrade(e.target.value as LetterGrade)}
                          className={inputCls}
                        >
                          {LETTER_GRADES.map((g) => (
                            <option key={g} value={g}>{g} ({gradePoint(g)} pts)</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {isPotentialCarryOver && (
                      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                        <Repeat className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          Carry-over / retake: {normalizeCourseCode(courseCode)} already appears in
                          another semester. Both attempts count toward your cumulative totals.
                        </span>
                      </div>
                    )}

                    {courseError && <div role="alert" className={`${errorBox} mt-4`}>{courseError}</div>}

                    <div className="mt-5 flex flex-wrap justify-end gap-2">
                      <button type="button" onClick={closeCourseForm} className={btnSecondary}>Cancel</button>
                      <button type="submit" disabled={courseSaving} className={btnPrimary}>
                        {courseSaving ? 'Saving...' : editingCourseId ? 'Save changes' : 'Save course'}
                      </button>
                    </div>
                  </form>
                )}

                {sem.courses.length === 0 ? (
                  <div className={`px-5 py-10 text-center text-sm ${muted}`}>
                    No courses in this semester yet.{' '}
                    <button
                      type="button"
                      onClick={() => openNewCourseForm(sem.id)}
                      className="font-semibold text-neutral-900 underline underline-offset-4 dark:text-white"
                    >
                      Add a course
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className={`border-b border-neutral-200 text-xs font-medium dark:border-neutral-800 ${muted}`}>
                            <th className="px-5 py-3">Code</th>
                            <th className="px-4 py-3">Title</th>
                            <th className="px-4 py-3 text-right">Units</th>
                            <th className="px-4 py-3 text-right">Grade</th>
                            <th className="px-4 py-3 text-right">GP</th>
                            <th className="px-4 py-3 text-right">QP</th>
                            <th className="px-5 py-3 text-right"><span className="sr-only">Actions</span></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
                          {sem.courses.map((course) => {
                            const multi =
                              (courseCodeCounts.get(normalizeCourseCode(course.courseCode)) ?? 0) > 1;
                            return (
                              <tr key={course.id} className="transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/30">
                                <td className={`${mono} whitespace-nowrap px-5 py-2.5 font-semibold text-neutral-900 dark:text-neutral-100`}>
                                  {course.courseCode}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-700 dark:text-neutral-300">
                                  <span>{course.courseTitle}</span>
                                  {multi && (
                                    <span className="ml-2 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                      Multiple attempts
                                    </span>
                                  )}
                                </td>
                                <td className={`${mono} px-4 py-2.5 text-right text-neutral-700 dark:text-neutral-300`}>{course.creditUnit}</td>
                                <td className={`${mono} px-4 py-2.5 text-right font-semibold ${course.grade === 'F' ? 'text-red-600 dark:text-red-400' : 'text-neutral-900 dark:text-neutral-100'}`}>
                                  {course.grade}
                                </td>
                                <td className={`${mono} px-4 py-2.5 text-right ${muted}`}>{gradePoint(course.grade)}</td>
                                <td className={`${mono} px-4 py-2.5 text-right font-semibold text-neutral-900 dark:text-neutral-100`}>
                                  {courseQualityPoints(course.creditUnit, course.grade)}
                                </td>
                                <td className="px-3 py-1 text-right">
                                  <div className="inline-flex items-center">
                                    <button type="button" onClick={() => openEditCourseForm(sem.id, course)} aria-label={`Edit ${course.courseCode}`} className={btnIcon}>
                                      <Edit2 className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCourse({ semesterLabel: `${sem.session} (${sem.term})`, course })}
                                      aria-label={`Delete ${course.courseCode}`}
                                      className={btnIconDanger}
                                    >
                                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-neutral-200 bg-neutral-50 text-sm font-semibold dark:border-neutral-800 dark:bg-neutral-950/40">
                            <td colSpan={2} className="px-5 py-3 text-neutral-700 dark:text-neutral-300">Subtotal</td>
                            <td className={`${mono} px-4 py-3 text-right text-neutral-900 dark:text-neutral-100`}>{semStats.totalUnits}</td>
                            <td colSpan={2} />
                            <td className={`${mono} px-4 py-3 text-right text-neutral-900 dark:text-neutral-100`}>{semStats.totalQp}</td>
                            <td className={`${mono} px-5 py-3 text-right text-emerald-600 dark:text-emerald-400`}>
                              GPA {formatGpa(semStats.roundedGpa)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    <div className="divide-y divide-neutral-100 md:hidden dark:divide-neutral-800">
                      {sem.courses.map((course) => {
                        const multi =
                          (courseCodeCounts.get(normalizeCourseCode(course.courseCode)) ?? 0) > 1;
                        return (
                          <div key={course.id} className="flex items-start justify-between gap-3 p-4">
                            <div className="min-w-0 flex-1">
                              <p className={`${mono} text-sm font-semibold text-neutral-900 dark:text-white`}>{course.courseCode}</p>
                              <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-300">{course.courseTitle}</p>
                              <p className={`${mono} mt-1.5 text-xs ${muted}`}>
                                {course.creditUnit} units · Grade{' '}
                                <span className={course.grade === 'F' ? 'font-semibold text-red-600 dark:text-red-400' : 'font-semibold text-neutral-900 dark:text-white'}>
                                  {course.grade}
                                </span>{' '}
                                · {courseQualityPoints(course.creditUnit, course.grade)} QP{multi ? ' · Multiple attempts' : ''}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center">
                              <button type="button" onClick={() => openEditCourseForm(sem.id, course)} aria-label={`Edit ${course.courseCode}`} className={btnIcon}>
                                <Edit2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCourse({ semesterLabel: `${sem.session} (${sem.term})`, course })}
                                aria-label={`Delete ${course.courseCode}`}
                                className={btnIconDanger}
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      <div className="flex items-center justify-between bg-neutral-50 px-4 py-3 text-xs font-semibold dark:bg-neutral-950/50">
                        <span className={muted}>{semStats.totalUnits} units · {semStats.totalQp} QP</span>
                        <span className={`${mono} text-emerald-600 dark:text-emerald-400`}>GPA {formatGpa(semStats.roundedGpa)}</span>
                      </div>
                    </div>
                  </>
                )}
              </section>
            );
          })}
        </div>
      )}

      {semModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sem-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-neutral-800 dark:bg-neutral-900">
            <h2 id="sem-modal-title" className="font-display text-lg font-semibold text-neutral-900 dark:text-white">
              {editingSemesterId ? 'Edit semester' : 'New semester'}
            </h2>
            <form onSubmit={handleSaveSemester} className="mt-5 space-y-4">
              <div>
                <label htmlFor="sem-session" className={labelCls}>Academic session</label>
                <select
                  id="sem-session"
                  value={semSession}
                  onChange={(e) => setSemSession(e.target.value)}
                  className={`${inputCls} font-mono-num`}
                >
                  {sessionChoices.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sem-level" className={labelCls}>Level</label>
                  <select id="sem-level" value={semLevel} onChange={(e) => setSemLevel(e.target.value as AcademicLevel)} className={inputCls}>
                    {ACADEMIC_LEVELS.map((lvl) => (<option key={lvl} value={lvl}>{lvl}</option>))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sem-term" className={labelCls}>Semester</label>
                  <select id="sem-term" value={semTerm} onChange={(e) => setSemTerm(e.target.value as SemesterTerm)} className={inputCls}>
                    {SEMESTER_TERMS.map((t) => (<option key={t} value={t}>{t} Semester</option>))}
                  </select>
                </div>
              </div>
              {semError && <div role="alert" className={errorBox}>{semError}</div>}
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setSemModalOpen(false)} className={btnSecondary}>Cancel</button>
                <button type="submit" disabled={semSaving} className={btnPrimary}>
                  {semSaving ? 'Saving...' : editingSemesterId ? 'Save semester' : 'Create semester'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeleteSem)}
        title="Delete semester?"
        description={
          confirmDeleteSem
            ? `Deleting ${confirmDeleteSem.session} (${confirmDeleteSem.term} Semester) permanently removes it and all ${confirmDeleteSem.courses.length} course(s) inside.`
            : ''
        }
        confirmLabel="Delete semester"
        loading={deleting}
        onConfirm={handleConfirmDeleteSemester}
        onCancel={() => setConfirmDeleteSem(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteCourse)}
        title="Remove course?"
        description={
          confirmDeleteCourse
            ? `Remove ${confirmDeleteCourse.course.courseCode} (${confirmDeleteCourse.course.courseTitle}) from ${confirmDeleteCourse.semesterLabel}? Your GPA and CGPA will recalculate.`
            : ''
        }
        confirmLabel="Remove course"
        loading={deleting}
        onConfirm={handleConfirmDeleteCourse}
        onCancel={() => setConfirmDeleteCourse(null)}
      />
    </div>
  );
}