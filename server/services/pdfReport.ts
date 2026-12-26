import PDFDocument from 'pdfkit';
import type { LabReportData } from '../../src/types/electronics.ts';

export function buildLabReportPdf(report: LabReportData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: report.experimentTitle || 'ElectroMind AI Lab Report',
        Author: report.studentName || 'Electronics Engineering Student',
        Creator: 'ElectroMind AI',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const primary = '#0f172a';
    const accent = '#2563eb';
    const muted = '#475569';
    const ruleColor = '#cbd5e1';

    // Top Header Banner
    doc.rect(0, 0, doc.page.width, 78).fill('#070b14');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(18).text('ElectroMind AI', 48, 22);
    doc.fillColor('#38bdf8').font('Helvetica').fontSize(10).text('Design. Simulate. Understand.  |  Electronics Engineering Lab Report', 48, 46);

    doc.y = 100;

    // Report Title
    doc.fillColor(primary).font('Helvetica-Bold').fontSize(17).text(report.experimentTitle || 'Untitled Experiment');
    doc.moveDown(0.35);

    // Metadata Row
    doc.font('Helvetica').fontSize(9.5).fillColor(muted);
    const metaLine = [
      `Student: ${report.studentName || '—'}`,
      `Course: ${report.courseName || 'Electronics & Communication Engineering'}`,
      `Date: ${report.date || new Date().toISOString().slice(0, 10)}`,
    ].join('   |   ');
    doc.text(metaLine);
    if (report.circuitName) {
      doc.text(`Circuit Reference: ${report.circuitName}`);
    }
    doc.moveDown(0.5);
    doc.moveTo(48, doc.y).lineTo(doc.page.width - 48, doc.y).strokeColor(accent).lineWidth(1.5).stroke();
    doc.moveDown(0.9);

    const addSection = (title: string, body: string) => {
      if (doc.y > 710) doc.addPage();
      doc.fillColor(accent).font('Helvetica-Bold').fontSize(11).text(title.toUpperCase());
      doc.moveDown(0.2);
      doc.moveTo(48, doc.y).lineTo(doc.page.width - 48, doc.y).strokeColor(ruleColor).lineWidth(0.5).stroke();
      doc.moveDown(0.35);
      doc.fillColor(primary).font('Helvetica').fontSize(10).text(body || 'N/A', {
        lineGap: 3,
      });
      doc.moveDown(0.8);
    };

    addSection('1. Aim', report.aim);
    addSection('2. Required Components', report.components);
    addSection('3. Theory & Governing Equations', report.theory);
    addSection('4. Mathematical Calculations', report.calculations);
    addSection('5. Simulation Results', report.simulationResults);

    // Observation Table
    if (report.observations && report.observations.length > 0) {
      if (doc.y > 620) doc.addPage();
      doc.fillColor(accent).font('Helvetica-Bold').fontSize(11).text('6. OBSERVATION TABLE');
      doc.moveDown(0.25);

      const startX = 48;
      const colWidths = [46, 118, 118, 118, 99];
      const headers = ['Trial', 'Input', 'Calculated', 'Simulated', 'Error (%)'];
      let y = doc.y;

      // Header Row
      doc.rect(startX, y, colWidths.reduce((a, b) => a + b, 0), 22).fill('#e2e8f0');
      let x = startX;
      doc.fillColor(primary).font('Helvetica-Bold').fontSize(9);
      headers.forEach((h, i) => {
        doc.text(h, x + 6, y + 6, { width: colWidths[i] - 12 });
        x += colWidths[i];
      });
      y += 22;

      doc.font('Helvetica').fontSize(9).fillColor(primary);
      report.observations.forEach((row, idx) => {
        if (y > 740) {
          doc.addPage();
          y = 48;
        }
        if (idx % 2 === 1) {
          doc.rect(startX, y, colWidths.reduce((a, b) => a + b, 0), 20).fill('#f8fafc');
        }
        let cx = startX;
        const cells = [String(row.trial), row.inputValue, row.calculatedValue, row.simulatedValue, row.errorPercent];
        cells.forEach((c, i) => {
          doc.fillColor(primary).text(c || '—', cx + 6, y + 5, { width: colWidths[i] - 12 });
          cx += colWidths[i];
        });
        doc.moveTo(startX, y + 20).lineTo(startX + colWidths.reduce((a, b) => a + b, 0), y + 20).strokeColor(ruleColor).lineWidth(0.5).stroke();
        y += 20;
      });
      doc.y = y + 16;
    }

    addSection('7. Result', report.result);
    addSection('8. Conclusion', report.conclusion);

    // Footer
    doc.moveDown(0.5);
    doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(
      'Generated locally by ElectroMind AI numerical laboratory engine. No external or paid APIs were used.',
      48,
      doc.page.height - 46,
      { align: 'center', width: doc.page.width - 96 }
    );

    doc.end();
  });
}
