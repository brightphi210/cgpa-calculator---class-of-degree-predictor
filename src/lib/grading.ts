import type {
  AcademicLevel,
  Course,
  DegreeClassKey,
  DegreeClassification,
  LetterGrade,
  Semester,
  SemesterTerm,
  SemesterWithCourses,
} from '../types/academic';

export const GRADE_POINTS: Record<LetterGrade, number> = {
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  E: 1,
  F: 0,
};

export const LETTER_GRADES: LetterGrade[] = ['A', 'B', 'C', 'D', 'E', 'F'];
export const ACADEMIC_LEVELS: AcademicLevel[] = ['100L', '200L', '300L', '400L', '500L'];
export const SEMESTER_TERMS: SemesterTerm[] = ['1st', '2nd'];

export const DEGREE_CLASSES: DegreeClassification[] = [
  {
    key: 'FIRST_CLASS',
    label: 'First Class Honours',
    shortLabel: 'First Class',
    minCgpa: 4.5,
    maxCgpa: 5.0,
    rangeLabel: '4.50–5.00',
  },
  {
    key: 'SECOND_UPPER',
    label: 'Second Class Upper Division (2:1)',
    shortLabel: '2:1 · Second Class Upper',
    minCgpa: 3.5,
    maxCgpa: 4.49,
    rangeLabel: '3.50–4.49',
  },
  {
    key: 'SECOND_LOWER',
    label: 'Second Class Lower Division (2:2)',
    shortLabel: '2:2 · Second Class Lower',
    minCgpa: 2.4,
    maxCgpa: 3.49,
    rangeLabel: '2.40–3.49',
  },
  {
    key: 'THIRD_CLASS',
    label: 'Third Class Honours',
    shortLabel: 'Third Class',
    minCgpa: 1.5,
    maxCgpa: 2.39,
    rangeLabel: '1.50–2.39',
  },
  {
    key: 'PASS',
    label: 'Pass',
    shortLabel: 'Pass',
    minCgpa: 1.0,
    maxCgpa: 1.49,
    rangeLabel: '1.00–1.49',
  },
  {
    key: 'FAIL',
    label: 'Fail',
    shortLabel: 'Fail',
    minCgpa: 0.0,
    maxCgpa: 0.99,
    rangeLabel: '0.00–0.99',
  },
];

export const CLASS_BOUNDARIES: Array<{ key: DegreeClassKey; boundary: number; label: string }> = [
  { key: 'FIRST_CLASS', boundary: 4.5, label: 'First Class' },
  { key: 'SECOND_UPPER', boundary: 3.5, label: 'Second Class Upper (2:1)' },
  { key: 'SECOND_LOWER', boundary: 2.4, label: 'Second Class Lower (2:2)' },
  { key: 'THIRD_CLASS', boundary: 1.5, label: 'Third Class' },
  { key: 'PASS', boundary: 1.0, label: 'Pass' },
];

/**
 * Exact integer half-up rounding to 2 decimal places from rational numerator / denominator.
 * Avoids IEEE-754 floating-point drift (e.g., 3.495 -> 3.50, 3.4949 -> 3.49).
 */
export function roundRationalHalfUp2(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return 0;
  }

  const sign = numerator * denominator < 0 ? -1 : 1;
  const absNum = BigInt(Math.round(Math.abs(numerator)));
  const absDen = BigInt(Math.round(Math.abs(denominator)));

  if (absDen === 0n) return 0;

  const scaled = absNum * 100n;
  let quotient = scaled / absDen;
  const remainder = scaled % absDen;

  if (remainder * 2n >= absDen) {
    quotient += 1n;
  }

  return (sign * Number(quotient)) / 100;
}

/**
 * Rounds a finite decimal number half-up to 2 decimal places without IEEE-754 binary drift.
 * Uses fixed decimal string parsing before integer half-up rounding.
 */
export function roundHalfUp2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  // Convert to 10-digit decimal string to neutralize binary float artifacts like 1.0049999999999999
  const fixed = Math.abs(value).toFixed(8);
  const [intPart, fracPart = ''] = fixed.split('.');
  const padded = fracPart.padEnd(8, '0');
  const cents = BigInt(intPart) * 100n + BigInt(padded.slice(0, 2));
  const restDigit = Number(padded[2] ?? '0');
  const roundedCents = restDigit >= 5 ? cents + 1n : cents;
  return (sign * Number(roundedCents)) / 100;
}

/**
 * Converts a number with up to 2 decimal places into exact integer hundredths ("cents").
 */
export function toHundredths(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(roundHalfUp2(value) * 100);
}

/**
 * Formats any GPA/CGPA value rounded half-up to 2 decimal places.
 */
export function formatGpa(value: number): string {
  return roundHalfUp2(value).toFixed(2);
}

/**
 * Returns the NUC 5.00 grade point (0..5) for a letter grade A..F.
 */
export function gradePoint(grade: LetterGrade): number {
  const gp = GRADE_POINTS[grade];
  if (gp === undefined) {
    throw new Error(`Invalid letter grade: ${String(grade)}`);
  }
  return gp;
}

/**
 * Computes exact integer quality points for a single course.
 */
export function courseQualityPoints(creditUnit: number, grade: LetterGrade): number {
  if (!Number.isInteger(creditUnit) || creditUnit < 1 || creditUnit > 6) {
    throw new Error(`Credit unit must be an integer between 1 and 6; received ${creditUnit}`);
  }
  return gradePoint(grade) * creditUnit;
}

/**
 * Computes exact semester totals and raw unrounded GPA.
 */
export function semesterTotals(courses: ReadonlyArray<Pick<Course, 'creditUnit' | 'grade'>>): {
  totalUnits: number;
  totalQp: number;
  rawGpa: number;
  roundedGpa: number;
} {
  let totalUnits = 0;
  let totalQp = 0;

  for (const course of courses) {
    totalUnits += course.creditUnit;
    totalQp += courseQualityPoints(course.creditUnit, course.grade);
  }

  if (totalUnits === 0) {
    return { totalUnits: 0, totalQp: 0, rawGpa: 0, roundedGpa: 0 };
  }

  return {
    totalUnits,
    totalQp,
    rawGpa: totalQp / totalUnits,
    roundedGpa: roundRationalHalfUp2(totalQp, totalUnits),
  };
}

/**
 * Pure Semester GPA = sum(QP) / sum(units) for that semester.
 */
export function semesterGpa(courses: ReadonlyArray<Pick<Course, 'creditUnit' | 'grade'>>): number {
  return semesterTotals(courses).rawGpa;
}

/**
 * Computes exact cumulative totals across all semesters (never averaging semester GPAs).
 */
export function cumulativeTotals(
  semesters: ReadonlyArray<{ courses: ReadonlyArray<Pick<Course, 'creditUnit' | 'grade'>> }>,
): {
  totalUnits: number;
  totalQp: number;
  rawCgpa: number;
  roundedCgpa: number;
  degreeClass: DegreeClassification;
} {
  let totalUnits = 0;
  let totalQp = 0;

  for (const sem of semesters) {
    for (const course of sem.courses) {
      totalUnits += course.creditUnit;
      totalQp += courseQualityPoints(course.creditUnit, course.grade);
    }
  }

  if (totalUnits === 0) {
    return {
      totalUnits: 0,
      totalQp: 0,
      rawCgpa: 0,
      roundedCgpa: 0,
      degreeClass: classify(0),
    };
  }

  const roundedCgpa = roundRationalHalfUp2(totalQp, totalUnits);

  return {
    totalUnits,
    totalQp,
    rawCgpa: totalQp / totalUnits,
    roundedCgpa,
    degreeClass: classify(roundedCgpa),
  };
}

/**
 * Pure CGPA = sum(QP across all semesters) / sum(units across all semesters).
 * Never computed as the arithmetic mean of semester GPAs.
 */
export function cgpa(
  semesters: ReadonlyArray<{ courses: ReadonlyArray<Pick<Course, 'creditUnit' | 'grade'>> }>,
): number {
  return cumulativeTotals(semesters).rawCgpa;
}

/**
 * Classifies a GPA/CGPA according to the NUC 5.00 scale.
 * Applies half-up rounding to 2 decimals ONLY for boundary classification.
 */
export function classify(value: number): DegreeClassification {
  const rounded = roundHalfUp2(value);
  const cents = Math.round(rounded * 100);

  if (cents >= 450) return DEGREE_CLASSES[0];
  if (cents >= 350) return DEGREE_CLASSES[1];
  if (cents >= 240) return DEGREE_CLASSES[2];
  if (cents >= 150) return DEGREE_CLASSES[3];
  if (cents >= 100) return DEGREE_CLASSES[4];
  return DEGREE_CLASSES[5];
}

/**
 * Classifies an exact rational numerator/denominator directly without intermediate float error.
 */
export function classifyRational(numerator: number, denominator: number): DegreeClassification {
  return classify(roundRationalHalfUp2(numerator, denominator));
}

/**
 * Projected CGPA = (Qc + Gf * Ur) / (Uc + Ur).
 */
export function projectCgpa(
  qc: number,
  uc: number,
  assumedGpa: number,
  remainingUnits: number,
): number {
  const totalUnits = uc + remainingUnits;
  if (totalUnits <= 0) return 0;
  const assumedCents = toHundredths(Math.max(0, Math.min(5, assumedGpa)));
  const numerator = qc * 100 + assumedCents * remainingUnits;
  const denominator = totalUnits * 100;
  return numerator / denominator;
}

export interface ProjectionEvaluation {
  rawProjectedCgpa: number;
  roundedProjectedCgpa: number;
  projectedClass: DegreeClassification;
  currentRoundedCgpa: number;
  deltaFromCurrent: number;
}

export function evaluateProjection(
  qc: number,
  uc: number,
  assumedGpa: number,
  remainingUnits: number,
): ProjectionEvaluation {
  const clampedGpa = Math.max(0, Math.min(5, assumedGpa));
  const totalUnits = uc + remainingUnits;
  const assumedCents = toHundredths(clampedGpa);
  const num = qc * 100 + assumedCents * remainingUnits;
  const den = totalUnits * 100;

  const currentRoundedCgpa = uc > 0 ? roundRationalHalfUp2(qc, uc) : 0;
  const roundedProjectedCgpa = totalUnits > 0 ? roundRationalHalfUp2(num, den) : 0;
  const rawProjectedCgpa = totalUnits > 0 ? num / den : 0;
  const deltaCents = toHundredths(roundedProjectedCgpa) - toHundredths(currentRoundedCgpa);

  return {
    rawProjectedCgpa,
    roundedProjectedCgpa,
    projectedClass: classify(roundedProjectedCgpa),
    currentRoundedCgpa,
    deltaFromCurrent: deltaCents / 100,
  };
}

/**
 * Required future GPA for a target CGPA T:
 * Greq = (T * (Uc + Ur) - Qc) / Ur.
 */
export function requiredGpa(
  targetCgpa: number,
  qc: number,
  uc: number,
  remainingUnits: number,
): number {
  if (remainingUnits <= 0) return 0;
  const targetCents = toHundredths(targetCgpa);
  const num = targetCents * (uc + remainingUnits) - qc * 100;
  const den = remainingUnits * 100;
  return num / den;
}

export type TargetFeasibilityStatus = 'SECURED' | 'FEASIBLE' | 'UNREACHABLE';

export interface TargetEvaluation {
  status: TargetFeasibilityStatus;
  rawRequiredGpa: number;
  roundedRequiredGpa: number;
  isFeasible: boolean;
  isAlreadySecured: boolean;
  isUnreachable: boolean;
  maxAttainableCgpa: number;
  maxAttainableClass: DegreeClassification;
  advisoryMessage: string;
}

export function evaluateTarget(
  targetCgpa: number,
  qc: number,
  uc: number,
  remainingUnits: number,
): TargetEvaluation {
  const clampedTarget = Math.max(0, Math.min(5, targetCgpa));
  const targetCents = toHundredths(clampedTarget);

  if (remainingUnits <= 0) {
    const currentRounded = uc > 0 ? roundRationalHalfUp2(qc, uc) : 0;
    const secured = toHundredths(currentRounded) >= targetCents;
    return {
      status: secured ? 'SECURED' : 'UNREACHABLE',
      rawRequiredGpa: secured ? 0 : Number.POSITIVE_INFINITY,
      roundedRequiredGpa: secured ? 0 : 5,
      isFeasible: secured,
      isAlreadySecured: secured,
      isUnreachable: !secured,
      maxAttainableCgpa: currentRounded,
      maxAttainableClass: classify(currentRounded),
      advisoryMessage: secured
        ? 'Your current CGPA already meets or exceeds this target.'
        : 'Add at least 1 remaining credit unit to compute a future required GPA.',
    };
  }

  // Exact rational numerator/denominator: num / den
  const num = targetCents * (uc + remainingUnits) - qc * 100;
  const den = remainingUnits * 100;
  const rawRequiredGpa = num / den;

  const maxNum = qc + 5 * remainingUnits;
  const maxDen = uc + remainingUnits;
  const maxAttainableCgpa = roundRationalHalfUp2(maxNum, maxDen);
  const maxAttainableClass = classify(maxAttainableCgpa);

  if (num <= 0) {
    return {
      status: 'SECURED',
      rawRequiredGpa,
      roundedRequiredGpa: 0,
      isFeasible: true,
      isAlreadySecured: true,
      isUnreachable: false,
      maxAttainableCgpa,
      maxAttainableClass,
      advisoryMessage: `Target CGPA of ${formatGpa(clampedTarget)} is already secured. Even a 0.00 GPA across your remaining ${remainingUnits} units keeps you at or above this threshold.`,
    };
  }

  // Strictly compare num / den > 5.00 using exact integer arithmetic
  if (num > 5 * den) {
    return {
      status: 'UNREACHABLE',
      rawRequiredGpa,
      roundedRequiredGpa: roundRationalHalfUp2(num, den),
      isFeasible: false,
      isAlreadySecured: false,
      isUnreachable: true,
      maxAttainableCgpa,
      maxAttainableClass,
      advisoryMessage: `Mathematically unreachable: reaching ${formatGpa(clampedTarget)} requires a ${roundRationalHalfUp2(num, den).toFixed(2)} average over ${remainingUnits} units (exceeds the 5.00 maximum). With straight A's (5.00 GPA), the highest attainable CGPA is ${formatGpa(maxAttainableCgpa)} (${maxAttainableClass.shortLabel}).`,
    };
  }

  const roundedReq = roundRationalHalfUp2(num, den);
  let gradeMixHint = 'Maintain steady passing grades across your remaining courses.';
  if (roundedReq >= 4.5) {
    gradeMixHint = 'Requires predominantly A grades with very few B grades across all remaining units.';
  } else if (roundedReq >= 3.5) {
    gradeMixHint = 'Requires mostly A and B grades across your remaining courses.';
  } else if (roundedReq >= 2.5) {
    gradeMixHint = 'Achievable with a balanced mix of B and C grades.';
  }

  return {
    status: 'FEASIBLE',
    rawRequiredGpa,
    roundedRequiredGpa: roundedReq,
    isFeasible: true,
    isAlreadySecured: false,
    isUnreachable: false,
    maxAttainableCgpa,
    maxAttainableClass,
    advisoryMessage: `Feasible: you need an average GPA of ${roundedReq.toFixed(2)} across your remaining ${remainingUnits} credit units. ${gradeMixHint}`,
  };
}

/**
 * Computes distance from current rounded CGPA to the next higher class boundary.
 */
export function distanceToNextBoundary(currentRoundedCgpa: number): {
  nextClass: DegreeClassification | null;
  boundary: number | null;
  distance: number;
} {
  const cents = toHundredths(currentRoundedCgpa);
  if (cents >= 450) {
    return { nextClass: null, boundary: null, distance: 0 };
  }
  if (cents >= 350) {
    return { nextClass: DEGREE_CLASSES[0], boundary: 4.5, distance: (450 - cents) / 100 };
  }
  if (cents >= 240) {
    return { nextClass: DEGREE_CLASSES[1], boundary: 3.5, distance: (350 - cents) / 100 };
  }
  if (cents >= 150) {
    return { nextClass: DEGREE_CLASSES[2], boundary: 2.4, distance: (240 - cents) / 100 };
  }
  if (cents >= 100) {
    return { nextClass: DEGREE_CLASSES[3], boundary: 1.5, distance: (150 - cents) / 100 };
  }
  return { nextClass: DEGREE_CLASSES[4], boundary: 1.0, distance: (100 - cents) / 100 };
}

/**
 * Validates academic session string in the form YYYY/YYYY where second year = first year + 1.
 */
export function isValidSession(session: string): boolean {
  const match = /^(\d{4})\/(\d{4})$/.exec(session.trim());
  if (!match) return false;
  const startYear = Number(match[1]);
  const endYear = Number(match[2]);
  return startYear >= 1960 && startYear <= 2099 && endYear === startYear + 1;
}

/**
 * Normalizes and validates course code (e.g. "CSC 201", "MTH101").
 */
export function normalizeCourseCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function isValidCourseCode(code: string): boolean {
  const normalized = normalizeCourseCode(code);
  return /^[A-Z]{2,5}\s?\d{3}[A-Z]?$/.test(normalized);
}

/**
 * Sorts semesters chronologically by session start year, then 1st before 2nd term, then level.
 */
export function sortSemestersChronologically<T extends Pick<Semester, 'session' | 'term' | 'level' | 'createdAt'>>(
  semesters: ReadonlyArray<T>,
): T[] {
  return [...semesters].sort((a, b) => {
    const yearA = Number(a.session.split('/')[0] || 0);
    const yearB = Number(b.session.split('/')[0] || 0);
    if (yearA !== yearB) return yearA - yearB;
    if (a.term !== b.term) return a.term === '1st' ? -1 : 1;
    const lvlA = Number(a.level.replace('L', ''));
    const lvlB = Number(b.level.replace('L', ''));
    if (lvlA !== lvlB) return lvlA - lvlB;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Builds chronological progression points for charts & semester tables.
 */
export interface SemesterProgressionPoint {
  semesterId: string;
  label: string;
  shortLabel: string;
  session: string;
  level: AcademicLevel;
  term: SemesterTerm;
  courseCount: number;
  semesterUnits: number;
  semesterQp: number;
  semesterGpa: number;
  cumulativeUnits: number;
  cumulativeQp: number;
  cumulativeCgpa: number;
}

export function buildSemesterProgression(
  semestersWithCourses: ReadonlyArray<SemesterWithCourses>,
): SemesterProgressionPoint[] {
  const ordered = sortSemestersChronologically(semestersWithCourses);
  let runningUnits = 0;
  let runningQp = 0;

  return ordered.map((sem) => {
    const semStats = semesterTotals(sem.courses);
    runningUnits += semStats.totalUnits;
    runningQp += semStats.totalQp;
    const cumCgpa = runningUnits > 0 ? roundRationalHalfUp2(runningQp, runningUnits) : 0;

    return {
      semesterId: sem.id,
      label: `${sem.session} · ${sem.term} (${sem.level})`,
      shortLabel: `${sem.level} ${sem.term}`,
      session: sem.session,
      level: sem.level,
      term: sem.term,
      courseCount: sem.courses.length,
      semesterUnits: semStats.totalUnits,
      semesterQp: semStats.totalQp,
      semesterGpa: semStats.roundedGpa,
      cumulativeUnits: runningUnits,
      cumulativeQp: runningQp,
      cumulativeCgpa: cumCgpa,
    };
  });
}
