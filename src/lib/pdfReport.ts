import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { PublicUser, SemesterWithCourses } from '../types/academic';
import {
  buildSemesterProgression,
  courseQualityPoints,
  cumulativeTotals,
  formatGpa,
  gradePoint,
  semesterTotals,
} from './grading';

interface LastAutoTableDoc extends jsPDF {
  lastAutoTable?: {
    finalY: number;
  };
}

function sanitizeFilenamePart(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'student';
}

/**
 * Generates a formatted A4 PDF academic planning report with summary KPIs,
 * vector GPA/CGPA progression chart, and semester-by-semester course tables.
 */
export function buildAcademicReportPdf(
  user: PublicUser,
  semesters: SemesterWithCourses[],
): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  }) as LastAutoTableDoc;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const totals = cumulativeTotals(semesters);
  const progression = buildSemesterProgression(semesters);
  const generatedDate = new Date().toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  let y = 16;

  // Header Section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(4, 120, 87); // Emerald 700
  doc.text('NUC 5.00 SCALE ACADEMIC PLANNING REPORT', margin, y);

  // Right-side CGPA Callout
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Cumulative GPA', pageWidth - margin, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(15, 23, 42);
  doc.text(user.fullName, margin, y);

  doc.setFontSize(16);
  doc.text(`${formatGpa(totals.roundedCgpa)} / 5.00`, pageWidth - margin, y, {
    align: 'right',
  });

  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${user.email}  ·  Generated ${generatedDate}`, margin, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(4, 120, 87);
  doc.text(
    `${totals.degreeClass.shortLabel} (${totals.degreeClass.rangeLabel})`,
    pageWidth - margin,
    y,
    { align: 'right' },
  );

  y += 6;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // Disclaimer Box
  const disclaimerText =
    'Academic Planning Notice: This report is for personal student planning based on the NUC 5.00 grading scale. It is not an official university transcript or Senate-approved academic record.';
  const disclaimerLines = doc.splitTextToSize(disclaimerText, contentWidth - 8);
  const disclaimerHeight = disclaimerLines.length * 4.2 + 5;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, disclaimerHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(disclaimerLines, margin + 4, y + 4.8);
  y += disclaimerHeight + 5;

  // Cumulative KPI Strip
  const stripHeight = 16;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, stripHeight, 1.5, 1.5, 'FD');

  const kpis = [
    { label: 'Semesters', value: String(semesters.length) },
    { label: 'Total Units (Uc)', value: String(totals.totalUnits) },
    { label: 'Total Quality Pts (Qc)', value: String(totals.totalQp) },
    { label: 'Class Standing', value: totals.degreeClass.shortLabel },
  ];
  const colW = contentWidth / 4;
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * colW + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    const valText = doc.splitTextToSize(kpi.value, colW - 6)[0] ?? kpi.value;
    doc.text(valText, x, y + 11.8);
  });

  y += stripHeight + 7;

  // Vector GPA & CGPA Progression Chart
  if (progression.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('GPA & CGPA Progression', margin, y);

    // Legend on right
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setFillColor(2, 132, 199);
    doc.rect(pageWidth - margin - 62, y - 2.6, 3, 2.2, 'F');
    doc.setTextColor(51, 65, 85);
    doc.text('Semester GPA', pageWidth - margin - 57.5, y - 0.5);

    doc.setFillColor(4, 120, 87);
    doc.rect(pageWidth - margin - 31, y - 2.6, 3, 2.2, 'F');
    doc.text('Cumulative CGPA', pageWidth - margin - 26.5, y - 0.5);

    y += 4;

    const chartBoxH = 48;
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, chartBoxH, 1.5, 1.5, 'FD');

    const plotLeft = margin + 12;
    const plotRight = pageWidth - margin - 14;
    const plotTop = y + 5;
    const plotBottom = y + chartBoxH - 9;
    const plotW = plotRight - plotLeft;
    const plotH = plotBottom - plotTop;

    const yForGpa = (val: number) => plotBottom - (Math.max(0, Math.min(5, val)) / 5) * plotH;

    // Horizontal grid & NUC threshold lines
    const refs = [
      { val: 5.0, label: '5.0', color: [226, 232, 240] as const, dashed: false },
      { val: 4.5, label: '4.50 (1st)', color: [5, 150, 105] as const, dashed: true },
      { val: 3.5, label: '3.50 (2:1)', color: [13, 148, 136] as const, dashed: true },
      { val: 2.4, label: '2.40 (2:2)', color: [2, 132, 199] as const, dashed: true },
      { val: 1.5, label: '1.50 (3rd)', color: [217, 119, 6] as const, dashed: true },
      { val: 0.0, label: '0.0', color: [203, 213, 225] as const, dashed: false },
    ];

    doc.setFontSize(6.5);
    for (const ref of refs) {
      const py = yForGpa(ref.val);
      doc.setDrawColor(ref.color[0], ref.color[1], ref.color[2]);
      doc.setLineWidth(ref.dashed ? 0.25 : 0.3);
      if (ref.dashed) {
        doc.setLineDashPattern([1.2, 1.2], 0);
      } else {
        doc.setLineDashPattern([], 0);
      }
      doc.line(plotLeft, py, plotRight, py);
      doc.setTextColor(100, 116, 139);
      doc.text(ref.val.toFixed(1), plotLeft - 2, py + 1, { align: 'right' });
      if (ref.dashed) {
        doc.setTextColor(ref.color[0], ref.color[1], ref.color[2]);
        doc.text(ref.label, plotRight + 1.5, py + 1);
      }
    }
    doc.setLineDashPattern([], 0);

    const pointCount = progression.length;
    const xForIndex = (idx: number) =>
      pointCount === 1 ? plotLeft + plotW / 2 : plotLeft + (idx / (pointCount - 1)) * plotW;

    // Draw Semester GPA line (sky blue)
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.55);
    for (let i = 0; i < pointCount - 1; i += 1) {
      doc.line(
        xForIndex(i),
        yForGpa(progression[i].semesterGpa),
        xForIndex(i + 1),
        yForGpa(progression[i + 1].semesterGpa),
      );
    }

    // Draw Cumulative CGPA line (emerald)
    doc.setDrawColor(4, 120, 87);
    doc.setLineWidth(0.75);
    for (let i = 0; i < pointCount - 1; i += 1) {
      doc.line(
        xForIndex(i),
        yForGpa(progression[i].cumulativeCgpa),
        xForIndex(i + 1),
        yForGpa(progression[i + 1].cumulativeCgpa),
      );
    }

    // Points and X labels
    doc.setFontSize(7);
    progression.forEach((pt, idx) => {
      const px = xForIndex(idx);
      const pySem = yForGpa(pt.semesterGpa);
      const pyCum = yForGpa(pt.cumulativeCgpa);

      doc.setFillColor(2, 132, 199);
      doc.circle(px, pySem, 0.9, 'F');

      doc.setFillColor(4, 120, 87);
      doc.circle(px, pyCum, 1.05, 'F');

      doc.setTextColor(71, 85, 105);
      doc.text(pt.shortLabel, px, plotBottom + 4.8, { align: 'center' });
    });

    y += chartBoxH + 8;
  }

  // Empty state note or Semester Tables
  if (semesters.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'No semesters or courses have been recorded yet.',
      margin,
      y + 4,
    );
  } else {
    for (const sem of semesters) {
      const semStats = semesterTotals(sem.courses);

      // Ensure space for semester header + at least 2 table rows
      if (y > pageHeight - 42) {
        doc.addPage();
        y = 18;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(`${sem.session} · ${sem.level} · ${sem.term} Semester`, margin, y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(4, 120, 87);
      doc.text(
        `${semStats.totalUnits} Units  ·  ${semStats.totalQp} QP  ·  GPA ${formatGpa(semStats.roundedGpa)}`,
        pageWidth - margin,
        y,
        { align: 'right' },
      );
      y += 2.5;

      if (sem.courses.length === 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.5);
        doc.setTextColor(100, 116, 139);
        doc.text('No courses registered for this semester.', margin, y + 4);
        y += 10;
        continue;
      }

      const bodyRows = sem.courses.map((c) => [
        c.courseCode,
        c.courseTitle,
        String(c.creditUnit),
        c.grade,
        String(gradePoint(c.grade)),
        String(courseQualityPoints(c.creditUnit, c.grade)),
      ]);

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Code', 'Course Title', 'Units', 'Grade', 'GP', 'QP']],
        body: bodyRows,
        foot: [
          [
            'Subtotal',
            `${sem.courses.length} ${sem.courses.length === 1 ? 'course' : 'courses'}`,
            String(semStats.totalUnits),
            '—',
            '—',
            `${semStats.totalQp} (GPA ${formatGpa(semStats.roundedGpa)})`,
          ],
        ],
        theme: 'grid',
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: 2.3,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.25,
        },
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [51, 65, 85],
          fontStyle: 'bold',
          fontSize: 8,
        },
        footStyles: {
          fillColor: [248, 250, 252],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          fontSize: 8.2,
        },
        columnStyles: {
          0: { cellWidth: 24, fontStyle: 'bold' },
          1: { cellWidth: 'auto' },
          2: { cellWidth: 15, halign: 'right' },
          3: { cellWidth: 16, halign: 'right', fontStyle: 'bold' },
          4: { cellWidth: 14, halign: 'right' },
          5: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
        },
      });

      y = (doc.lastAutoTable?.finalY ?? y + 20) + 7;
    }
  }

  // Page Footers
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'Student planning summary (NUC 5.00 scale) — Not an official transcript.',
      margin,
      pageHeight - 8,
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `academic-summary-${sanitizeFilenamePart(user.fullName)}-${dateTag}.pdf`;

  return { doc, filename };
}

export function downloadAcademicReportPdf(
  user: PublicUser,
  semesters: SemesterWithCourses[],
): string {
  const { doc, filename } = buildAcademicReportPdf(user, semesters);
  doc.save(filename);
  return filename;
}
