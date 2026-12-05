import { describe, expect, it } from 'vitest';
import { buildAcademicReportPdf } from './pdfReport';
import type { PublicUser, SemesterWithCourses } from '../types/academic';

const MOCK_USER: PublicUser = {
  id: 'usr_1',
  fullName: 'Chinedu Okafor',
  email: 'chinedu.okafor@student.edu.ng',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const MOCK_SEMESTERS: SemesterWithCourses[] = [
  {
    id: 'sem_1',
    userId: 'usr_1',
    session: '2023/2024',
    level: '100L',
    term: '1st',
    createdAt: '2026-01-01T00:00:00.000Z',
    courses: [
      {
        id: 'crs_1',
        semesterId: 'sem_1',
        courseCode: 'CSC 101',
        courseTitle: 'Introduction to Computer Science',
        creditUnit: 3,
        grade: 'A',
      },
      {
        id: 'crs_2',
        semesterId: 'sem_1',
        courseCode: 'MTH 101',
        courseTitle: 'Elementary Mathematics I',
        creditUnit: 3,
        grade: 'B',
      },
    ],
  },
];

describe('PDF Academic Report Builder', () => {
  it('generates a valid PDF document and sanitized filename for populated records', () => {
    const { doc, filename } = buildAcademicReportPdf(MOCK_USER, MOCK_SEMESTERS);
    expect(filename).toMatch(/^academic-summary-chinedu-okafor-\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    const bytes = doc.output('arraybuffer');
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });

  it('handles empty semesters cleanly without failing', () => {
    const { doc } = buildAcademicReportPdf(MOCK_USER, []);
    expect(doc.getNumberOfPages()).toBe(1);
    const bytes = doc.output('arraybuffer');
    expect(bytes.byteLength).toBeGreaterThan(500);
  });
});
