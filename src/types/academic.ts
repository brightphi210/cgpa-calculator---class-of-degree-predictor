export type LetterGrade = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export type AcademicLevel = '100L' | '200L' | '300L' | '400L' | '500L';

export type SemesterTerm = '1st' | '2nd';

export type DegreeClassKey =
  | 'FIRST_CLASS'
  | 'SECOND_UPPER'
  | 'SECOND_LOWER'
  | 'THIRD_CLASS'
  | 'PASS'
  | 'FAIL';

export interface DegreeClassification {
  key: DegreeClassKey;
  label: string;
  shortLabel: string;
  minCgpa: number;
  maxCgpa: number;
  rangeLabel: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
}

export interface Semester {
  id: string;
  userId: string;
  session: string; // e.g. "2025/2026"
  level: AcademicLevel;
  term: SemesterTerm;
  createdAt: string;
}

export interface Course {
  id: string;
  semesterId: string;
  courseCode: string;
  courseTitle: string;
  creditUnit: number; // integer 1..6
  grade: LetterGrade;
}

export interface SemesterWithCourses extends Semester {
  courses: Course[];
}

export interface PredictionScenario {
  id: string;
  userId: string;
  label: string;
  remainingUnits: number;
  assumedGpa: number;
  projectedCgpa: number;
  createdAt: string;
}

export interface DegreeTarget {
  id: string;
  userId: string;
  targetClass: string;
  targetCgpa: number;
  remainingUnits: number;
  requiredGpa: number;
  createdAt: string;
}

export type ThemeMode = 'light' | 'dark';

export type AppRoute =
  | 'dashboard'
  | 'semesters'
  | 'predictor'
  | 'solver'
  | 'reports'
  | 'help';
