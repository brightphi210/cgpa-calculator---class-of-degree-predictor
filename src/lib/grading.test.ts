import { describe, expect, it } from 'vitest';
import {
  cgpa,
  classify,
  classifyRational,
  courseQualityPoints,
  distanceToNextBoundary,
  evaluateProjection,
  evaluateTarget,
  formatGpa,
  gradePoint,
  isValidCourseCode,
  isValidSession,
  projectCgpa,
  requiredGpa,
  roundHalfUp2,
  roundRationalHalfUp2,
  semesterGpa,
} from './grading';

describe('NUC 5.00 Grading & Quality Points', () => {
  it('maps letter grades A–F to 5–0 points', () => {
    expect(gradePoint('A')).toBe(5);
    expect(gradePoint('B')).toBe(4);
    expect(gradePoint('C')).toBe(3);
    expect(gradePoint('D')).toBe(2);
    expect(gradePoint('E')).toBe(1);
    expect(gradePoint('F')).toBe(0);
  });

  it('computes exact integer quality points: A in 4-unit = 20 QP; B in 2-unit = 8 QP', () => {
    expect(courseQualityPoints(4, 'A')).toBe(20);
    expect(courseQualityPoints(2, 'B')).toBe(8);
    expect(courseQualityPoints(3, 'F')).toBe(0);
  });

  it('rejects out-of-range credit units', () => {
    expect(() => courseQualityPoints(0, 'A')).toThrow();
    expect(() => courseQualityPoints(7, 'A')).toThrow();
    expect(() => courseQualityPoints(2.5, 'B')).toThrow();
  });
});

describe('Semester GPA & Weighted CGPA', () => {
  it('computes semester GPA as sum(QP) / sum(units)', () => {
    const courses = [
      { creditUnit: 4, grade: 'A' as const }, // 20 QP
      { creditUnit: 2, grade: 'B' as const }, // 8 QP
    ];
    // 28 / 6 = 4.6666... -> 4.67 when formatted half-up
    expect(semesterGpa(courses)).toBeCloseTo(28 / 6, 10);
    expect(formatGpa(semesterGpa(courses))).toBe('4.67');
  });

  it('proves CGPA is NOT the arithmetic mean of semester GPAs', () => {
    // Semester 1: 6 units -> 28 QP -> GPA = 4.67
    const sem1 = {
      courses: [
        { creditUnit: 4, grade: 'A' as const },
        { creditUnit: 2, grade: 'B' as const },
      ],
    };
    // Semester 2: 14 units -> 48 QP -> GPA = 3.43
    const sem2 = {
      courses: [
        { creditUnit: 4, grade: 'C' as const }, // 12 QP
        { creditUnit: 4, grade: 'C' as const }, // 12 QP
        { creditUnit: 6, grade: 'B' as const }, // 24 QP
      ],
    };

    const gpa1 = semesterGpa(sem1.courses); // ~4.6667
    const gpa2 = semesterGpa(sem2.courses); // ~3.4286
    const naiveMeanOfGpas = (gpa1 + gpa2) / 2; // ~4.0476

    const trueCgpa = cgpa([sem1, sem2]); // (28 + 48) / (6 + 14) = 76 / 20 = 3.80
    expect(trueCgpa).toBe(3.8);
    expect(formatGpa(trueCgpa)).toBe('3.80');
    expect(trueCgpa).not.toBeCloseTo(naiveMeanOfGpas, 2);
  });

  it('includes both attempts in cumulative totals for carry-over retakes', () => {
    const sem1 = { courses: [{ creditUnit: 3, grade: 'F' as const }] }; // 0 QP, 3 units
    const sem2 = { courses: [{ creditUnit: 3, grade: 'B' as const }] }; // 12 QP, 3 units
    // Total = 12 QP / 6 units = 2.00
    expect(cgpa([sem1, sem2])).toBe(2.0);
  });
});

describe('Half-Up Rounding & Degree Classification Boundaries', () => {
  it('classifies exact boundaries and values immediately below them', () => {
    expect(classify(4.5).key).toBe('FIRST_CLASS');
    expect(classify(4.49).key).toBe('SECOND_UPPER');

    expect(classify(3.5).key).toBe('SECOND_UPPER');
    expect(classify(3.49).key).toBe('SECOND_LOWER');

    expect(classify(2.4).key).toBe('SECOND_LOWER');
    expect(classify(2.39).key).toBe('THIRD_CLASS');

    expect(classify(1.5).key).toBe('THIRD_CLASS');
    expect(classify(1.49).key).toBe('PASS');

    expect(classify(1.0).key).toBe('PASS');
    expect(classify(0.99).key).toBe('FAIL');
    expect(classify(0.0).key).toBe('FAIL');
  });

  it('applies exact half-up rounding to 2 decimals without floating-point boundary drift', () => {
    // 699 / 200 = 3.495 -> rounds half-up to 3.50 -> Second Class Upper (2:1)
    expect(roundRationalHalfUp2(699, 200)).toBe(3.5);
    expect(classifyRational(699, 200).key).toBe('SECOND_UPPER');

    // 3494 / 1000 = 3.494 -> rounds half-up to 3.49 -> Second Class Lower (2:2)
    expect(roundRationalHalfUp2(3494, 1000)).toBe(3.49);
    expect(classifyRational(3494, 1000).key).toBe('SECOND_LOWER');

    // Floating-point edge cases like 1.005 -> 1.01
    expect(roundHalfUp2(1.005)).toBe(1.01);
    expect(roundHalfUp2(3.495)).toBe(3.5);
    expect(roundHalfUp2(3.4949)).toBe(3.49);
  });

  it('computes exact distance to next class boundary', () => {
    expect(distanceToNextBoundary(4.18)).toEqual(
      expect.objectContaining({ boundary: 4.5, distance: 0.32 }),
    );
    expect(distanceToNextBoundary(4.5)).toEqual(
      expect.objectContaining({ nextClass: null, boundary: null, distance: 0 }),
    );
  });
});

describe('What-If Predictor & Target Solver', () => {
  it('computes projected CGPA accurately', () => {
    // Qc = 80, Uc = 20 (CGPA = 4.00); Gf = 5.00, Ur = 20 -> (80 + 100) / 40 = 4.50
    const proj = projectCgpa(80, 20, 5.0, 20);
    expect(proj).toBe(4.5);

    const evalRes = evaluateProjection(80, 20, 5.0, 20);
    expect(evalRes.roundedProjectedCgpa).toBe(4.5);
    expect(evalRes.projectedClass.key).toBe('FIRST_CLASS');
    expect(evalRes.deltaFromCurrent).toBe(0.5);
  });

  it('triggers feasibility warning when required GPA exceeds 5.00 and shows highest attainable class', () => {
    // Qc = 60, Uc = 20 (CGPA = 3.00); Target = 4.50 (First Class); Ur = 10
    // Greq = (4.50 * 30 - 60) / 10 = (135 - 60) / 10 = 7.50 > 5.00
    expect(requiredGpa(4.5, 60, 20, 10)).toBe(7.5);

    const res = evaluateTarget(4.5, 60, 20, 10);
    expect(res.status).toBe('UNREACHABLE');
    expect(res.isUnreachable).toBe(true);
    expect(res.isFeasible).toBe(false);
    // Max attainable with Gf = 5.00: (60 + 50) / 30 = 110 / 30 = 3.67 (2:1)
    expect(res.maxAttainableCgpa).toBe(3.67);
    expect(res.maxAttainableClass.key).toBe('SECOND_UPPER');
    expect(res.advisoryMessage.toLowerCase()).toContain('unreachable');
  });

  it('detects strict unreachability even just above 5.00 (e.g., 5.004)', () => {
    // Qc = 9996 / 100? Let's construct integer QP/units where Greq = 5.01:
    // Uc = 50, Qc = 150, Ur = 25, Target = 3.67 -> num = 367*75 - 15000 = 27525 - 15000 = 12525, den = 2500 -> 5.01
    const res = evaluateTarget(3.67, 150, 50, 25);
    expect(res.isUnreachable).toBe(true);
  });

  it('reports target already secured when required GPA <= 0', () => {
    // Qc = 140, Uc = 30 (4.67 CGPA); Target = 3.50; Ur = 10 -> Greq = (3.5*40 - 140)/10 = 0
    const res = evaluateTarget(3.5, 140, 30, 10);
    expect(res.status).toBe('SECURED');
    expect(res.isAlreadySecured).toBe(true);
    expect(res.isFeasible).toBe(true);
  });
});

describe('Input Validation Helpers', () => {
  it('validates Nigerian academic session format YYYY/YYYY', () => {
    expect(isValidSession('2025/2026')).toBe(true);
    expect(isValidSession('2025/2027')).toBe(false);
    expect(isValidSession('25/26')).toBe(false);
  });

  it('validates course codes', () => {
    expect(isValidCourseCode('CSC 201')).toBe(true);
    expect(isValidCourseCode('mth101')).toBe(true);
    expect(isValidCourseCode('123')).toBe(false);
  });
});
