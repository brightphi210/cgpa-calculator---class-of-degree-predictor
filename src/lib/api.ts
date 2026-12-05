import type { User } from '@supabase/supabase-js';
import type {
  AcademicLevel,
  Course,
  DegreeTarget,
  LetterGrade,
  PredictionScenario,
  PublicUser,
  SemesterTerm,
  SemesterWithCourses,
  ThemeMode,
} from '../types/academic';
import { normalizeCourseCode } from './grading';
import { supabase } from './Supabase';

/* -------------------------------------------------------------------------- */
/* Errors                                                                     */
/* -------------------------------------------------------------------------- */

export class ApiError extends Error {
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

function raise(error: { message: string; code?: string }, fallback: string): never {
  if (error.code === '23505') {
    throw new ApiError('That record already exists.', error.code);
  }
  if (error.code === 'PGRST301' || /jwt/i.test(error.message)) {
    throw new ApiError('Your session has expired. Please sign in again.', 'session_expired');
  }
  throw new ApiError(fallback, error.code);
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/* -------------------------------------------------------------------------- */
/* Theme preference (UI-only, kept on the device)                             */
/* -------------------------------------------------------------------------- */

const THEME_KEY = 'nuc-cgpa-theme';

export function getThemePreference(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    /* storage unavailable */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function setThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage unavailable */
  }
}

/* -------------------------------------------------------------------------- */
/* Auth                                                                       */
/* -------------------------------------------------------------------------- */

function toPublicUser(user: User): PublicUser {
  const meta = (user.user_metadata ?? {}) as { full_name?: string };
  const email = user.email ?? '';
  return {
    id: user.id,
    fullName: meta.full_name?.trim() || email.split('@')[0] || 'Student',
    email,
    createdAt: user.created_at,
  };
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<PublicUser> {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: { data: { full_name: input.fullName.trim() } },
  });
  if (error) {
    throw new ApiError(error.message || 'Unable to create account.', error.code);
  }
  // When "Confirm email" is enabled in Supabase, no session is returned until the link is clicked.
  if (!data.session || !data.user) {
    throw new ApiError(
      'Account created. Check your email to confirm your address, then sign in.',
      'confirm_email',
    );
  }
  return toPublicUser(data.user);
}

export async function loginUser(input: { email: string; password: string }): Promise<PublicUser> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email.trim().toLowerCase(),
    password: input.password,
  });
  if (error || !data.user) {
    if (error?.code === 'email_not_confirmed') {
      throw new ApiError('Please confirm your email address before signing in.', error.code);
    }
    throw new ApiError('Invalid email or password.', error?.code);
  }
  return toPublicUser(data.user);
}

export async function logoutUser(): Promise<void> {
  await supabase.auth.signOut();
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ? toPublicUser(data.session.user) : null;
}

/** Calls back when the session ends (sign-out elsewhere, expired refresh token, account deleted). */
export function onSignedOut(callback: () => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') callback();
  });
  return () => data.subscription.unsubscribe();
}

export async function deleteUserAccount(_userId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) raise(error, 'Unable to delete your account.');
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
}

/* -------------------------------------------------------------------------- */
/* Semesters & courses                                                        */
/* -------------------------------------------------------------------------- */

interface CourseRow {
  id: string;
  semester_id: string;
  course_code: string;
  course_title: string;
  credit_unit: number;
  grade: LetterGrade;
  created_at: string;
}

interface SemesterRow {
  id: string;
  user_id: string;
  session: string;
  level: AcademicLevel;
  term: SemesterTerm;
  created_at: string;
  courses: CourseRow[] | null;
}

const mapCourse = (r: CourseRow): Course =>
  ({
    id: r.id,
    semesterId: r.semester_id,
    courseCode: r.course_code,
    courseTitle: r.course_title,
    creditUnit: r.credit_unit,
    grade: r.grade,
  }) as Course;

export async function getSemesters(userId: string): Promise<SemesterWithCourses[]> {
  const { data, error } = await supabase
    .from('semesters')
    .select(
      'id, user_id, session, level, term, created_at, courses(id, semester_id, course_code, course_title, credit_unit, grade, created_at)',
    )
    .eq('user_id', userId);
  if (error) raise(error, 'Failed to load semesters.');

  const rows = (data ?? []) as unknown as SemesterRow[];
  return rows
    .map(
      (r) =>
        ({
          id: r.id,
          userId: r.user_id,
          session: r.session,
          level: r.level,
          term: r.term,
          courses: [...(r.courses ?? [])]
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map(mapCourse),
        }) as SemesterWithCourses,
    )
    .sort(
      (a, b) =>
        a.session.localeCompare(b.session) ||
        a.level.localeCompare(b.level) ||
        a.term.localeCompare(b.term),
    );
}

export async function saveSemester(input: {
  id?: string;
  userId: string;
  session: string;
  level: AcademicLevel;
  term: SemesterTerm;
}): Promise<{ id: string; session: string; level: AcademicLevel; term: SemesterTerm }> {
  const payload = {
    user_id: input.userId,
    session: input.session.trim(),
    level: input.level,
    term: input.term,
  };

  const query = input.id
    ? supabase.from('semesters').update(payload).eq('id', input.id).eq('user_id', input.userId)
    : supabase.from('semesters').insert(payload);

  const { data, error } = await query.select('id, session, level, term').single();
  if (error) {
    if (error.code === '23505') {
      throw new ApiError('That session, level and semester already exists.', error.code);
    }
    raise(error, 'Unable to save semester.');
  }
  return data as { id: string; session: string; level: AcademicLevel; term: SemesterTerm };
}

export async function deleteSemester(userId: string, semesterId: string): Promise<void> {
  const { error } = await supabase
    .from('semesters')
    .delete()
    .eq('id', semesterId)
    .eq('user_id', userId);
  if (error) raise(error, 'Failed to delete semester.');
}

export async function saveCourse(
  userId: string,
  input: {
    id?: string;
    semesterId: string;
    courseCode: string;
    courseTitle: string;
    creditUnit: number;
    grade: LetterGrade;
  },
): Promise<void> {
  const payload = {
    user_id: userId,
    semester_id: input.semesterId,
    course_code: normalizeCourseCode(input.courseCode),
    course_title: input.courseTitle.trim(),
    credit_unit: input.creditUnit,
    grade: input.grade,
  };

  const { error } = input.id
    ? await supabase.from('courses').update(payload).eq('id', input.id).eq('user_id', userId)
    : await supabase.from('courses').insert(payload);
  if (error) raise(error, 'Unable to save course.');
}

export async function deleteCourse(userId: string, courseId: string): Promise<void> {
  const { error } = await supabase.from('courses').delete().eq('id', courseId).eq('user_id', userId);
  if (error) raise(error, 'Failed to delete course.');
}

/* -------------------------------------------------------------------------- */
/* Prediction scenarios                                                       */
/* -------------------------------------------------------------------------- */

interface ScenarioRow {
  id: string;
  user_id: string;
  label: string;
  remaining_units: number;
  assumed_gpa: number | string;
  projected_cgpa: number | string;
  current_qp: number;
  current_units: number;
  created_at: string;
}

const mapScenario = (r: ScenarioRow): PredictionScenario =>
  ({
    id: r.id,
    userId: r.user_id,
    label: r.label,
    remainingUnits: r.remaining_units,
    assumedGpa: Number(r.assumed_gpa),
    projectedCgpa: Number(r.projected_cgpa),
    currentQp: r.current_qp,
    currentUnits: r.current_units,
    createdAt: r.created_at,
  }) as PredictionScenario;

export async function getScenarios(userId: string): Promise<PredictionScenario[]> {
  const { data, error } = await supabase
    .from('prediction_scenarios')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) raise(error, 'Failed to load scenarios.');
  return ((data ?? []) as ScenarioRow[]).map(mapScenario);
}

export async function saveScenario(input: {
  userId: string;
  label: string;
  remainingUnits: number;
  assumedGpa: number;
  currentQp: number;
  currentUnits: number;
}): Promise<void> {
  // Projected CGPA = (Qc + Gf × Ur) / (Uc + Ur)
  const projected = round2(
    (input.currentQp + input.assumedGpa * input.remainingUnits) /
    (input.currentUnits + input.remainingUnits),
  );

  const { error } = await supabase.from('prediction_scenarios').insert({
    user_id: input.userId,
    label: input.label.trim(),
    remaining_units: input.remainingUnits,
    assumed_gpa: round2(input.assumedGpa),
    projected_cgpa: projected,
    current_qp: input.currentQp,
    current_units: input.currentUnits,
  });
  if (error) raise(error, 'Could not save scenario.');
}

export async function deleteScenario(userId: string, scenarioId: string): Promise<void> {
  const { error } = await supabase
    .from('prediction_scenarios')
    .delete()
    .eq('id', scenarioId)
    .eq('user_id', userId);
  if (error) raise(error, 'Failed to delete scenario.');
}

/* -------------------------------------------------------------------------- */
/* Degree targets                                                             */
/* -------------------------------------------------------------------------- */

interface TargetRow {
  id: string;
  user_id: string;
  target_class: string;
  target_cgpa: number | string;
  remaining_units: number;
  required_gpa: number | string;
  current_qp: number;
  current_units: number;
  created_at: string;
}

const mapTarget = (r: TargetRow): DegreeTarget =>
  ({
    id: r.id,
    userId: r.user_id,
    targetClass: r.target_class,
    targetCgpa: Number(r.target_cgpa),
    remainingUnits: r.remaining_units,
    requiredGpa: Number(r.required_gpa),
    currentQp: r.current_qp,
    currentUnits: r.current_units,
    createdAt: r.created_at,
  }) as DegreeTarget;

export async function getTargets(userId: string): Promise<DegreeTarget[]> {
  const { data, error } = await supabase
    .from('degree_targets')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) raise(error, 'Failed to load targets.');
  return ((data ?? []) as TargetRow[]).map(mapTarget);
}

export async function saveTarget(input: {
  userId: string;
  targetClass: string;
  targetCgpa: number;
  remainingUnits: number;
  currentQp: number;
  currentUnits: number;
}): Promise<void> {
  // Required GPA = (T × (Uc + Ur) − Qc) / Ur   (may exceed 5 = unreachable, or be <= 0 = secured)
  const required = round2(
    (input.targetCgpa * (input.currentUnits + input.remainingUnits) - input.currentQp) /
    input.remainingUnits,
  );

  const { error } = await supabase.from('degree_targets').insert({
    user_id: input.userId,
    target_class: input.targetClass,
    target_cgpa: round2(input.targetCgpa),
    remaining_units: input.remainingUnits,
    required_gpa: required,
    current_qp: input.currentQp,
    current_units: input.currentUnits,
  });
  if (error) raise(error, 'Unable to save target.');
}

export async function deleteTarget(userId: string, targetId: string): Promise<void> {
  const { error } = await supabase
    .from('degree_targets')
    .delete()
    .eq('id', targetId)
    .eq('user_id', userId);
  if (error) raise(error, 'Failed to delete target.');
}

/* -------------------------------------------------------------------------- */
/* Optional sample record (written to YOUR Supabase tables, not hard-coded UI) */
/* -------------------------------------------------------------------------- */

type DemoCourse = [code: string, title: string, unit: number, grade: LetterGrade];

const DEMO_SEMESTERS: Array<{
  session: string;
  level: AcademicLevel;
  term: SemesterTerm;
  courses: DemoCourse[];
}> = [
    {
      session: '2022/2023',
      level: '100L',
      term: '1st',
      courses: [
        ['CSC 101', 'Introduction to Computer Science', 3, 'B'],
        ['MTH 101', 'Elementary Mathematics I', 3, 'A'],
        ['PHY 101', 'General Physics I', 3, 'B'],
        ['GST 111', 'Communication in English', 2, 'A'],
        ['STA 111', 'Descriptive Statistics', 3, 'C'],
      ],
    },
    {
      session: '2022/2023',
      level: '100L',
      term: '2nd',
      courses: [
        ['CSC 102', 'Introduction to Programming', 3, 'A'],
        ['MTH 102', 'Elementary Mathematics II', 3, 'B'],
        ['PHY 102', 'General Physics II', 3, 'C'],
        ['GST 112', 'Logic, Philosophy and Human Existence', 2, 'B'],
      ],
    },
    {
      session: '2023/2024',
      level: '200L',
      term: '1st',
      courses: [
        ['CSC 201', 'Computer Programming I', 3, 'B'],
        ['MTH 201', 'Mathematical Methods I', 3, 'F'],
        ['CSC 203', 'Discrete Structures', 3, 'A'],
        ['CSC 205', 'Operating Systems I', 3, 'B'],
      ],
    },
    {
      session: '2023/2024',
      level: '200L',
      term: '2nd',
      courses: [
        ['CSC 202', 'Computer Programming II', 3, 'A'],
        ['MTH 201', 'Mathematical Methods I', 3, 'C'],
        ['CSC 204', 'Data Structures', 3, 'B'],
        ['CSC 206', 'Computer Architecture', 3, 'A'],
      ],
    },
  ];

export async function loadDemoData(userId: string): Promise<SemesterWithCourses[]> {
  const { error: wipeError } = await supabase.from('semesters').delete().eq('user_id', userId);
  if (wipeError) raise(wipeError, 'Unable to reset existing semesters.');

  const { data: inserted, error: semError } = await supabase
    .from('semesters')
    .insert(
      DEMO_SEMESTERS.map((s) => ({
        user_id: userId,
        session: s.session,
        level: s.level,
        term: s.term,
      })),
    )
    .select('id, session, level, term');
  if (semError) raise(semError, 'Unable to create demo semesters.');

  const idByKey = new Map(
    (inserted ?? []).map((s) => [`${s.session}|${s.level}|${s.term}`, s.id as string]),
  );

  const courseRows = DEMO_SEMESTERS.flatMap((s) => {
    const semesterId = idByKey.get(`${s.session}|${s.level}|${s.term}`);
    if (!semesterId) return [];
    return s.courses.map(([code, title, unit, grade]) => ({
      user_id: userId,
      semester_id: semesterId,
      course_code: normalizeCourseCode(code),
      course_title: title,
      credit_unit: unit,
      grade,
    }));
  });

  const { error: courseError } = await supabase.from('courses').insert(courseRows);
  if (courseError) raise(courseError, 'Unable to create demo courses.');

  return getSemesters(userId);
}