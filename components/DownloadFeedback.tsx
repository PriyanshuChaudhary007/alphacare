'use client';

import { Button } from '@/components/ui/button';
import { jsPDF } from 'jspdf';

type DownloadFeedbackPDFProps = {
  interviewTitle: string;
  feedback: Feedback;
};

// Resolves to a PNG data URL, or null if the background can't be loaded.
const loadBackground = (src: string): Promise<string | null> =>
  new Promise((resolve) => {
    const img = new Image();
    // Handlers must be attached before `src` — a cached image can finish
    // loading immediately and would otherwise never fire `onload`.
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;

      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);

      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

const DownloadFeedbackPDF = ({
  interviewTitle,
  feedback,
}: DownloadFeedbackPDFProps) => {
  const handleDownloadPDF = async () => {
    const doc = new jsPDF('p', 'mm', 'a4');

    const dataUrl = await loadBackground('/pattern.png');

    // Add background
    if (dataUrl) {
      doc.addImage(dataUrl, 'PNG', 0, 0, 210, 297); // A4 full page
    }

    let y = 30;

    // Starts a new page when the cursor runs past the printable area.
    const ensureSpace = (needed: number) => {
      if (y + needed <= 270) return;
      doc.addPage();
      if (dataUrl) doc.addImage(dataUrl, 'PNG', 0, 0, 210, 297);
      y = 30;
    };

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(`Feedback on the Checkup - ${interviewTitle}`, 105, y, {
      align: 'center',
    });
    y += 12;

    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Overall Score: ${feedback.totalScore}/100`, 15, y);
    doc.text(new Date(feedback.createdAt).toLocaleString(), 150, y, {
      align: 'right',
    });
    y += 10;

    doc.setFont('helvetica', 'bold');
    doc.text('Final Assessment:', 15, y);
    y += 8;
    doc.setFont('helvetica', 'normal');
    const assessmentLines = doc.splitTextToSize(feedback.finalAssessment, 180);
    ensureSpace(assessmentLines.length * 6);
    doc.text(assessmentLines, 15, y);
    y += assessmentLines.length * 6;

    doc.setFont('helvetica', 'bold');
    ensureSpace(10);
    doc.text('Breakdown:', 15, y);
    y += 10;
    doc.setFont('helvetica', 'normal');
    feedback.categoryScores.forEach((category, index) => {
      const lines = doc.splitTextToSize(category.comment, 180);
      ensureSpace(lines.length * 6 + 8);
      doc.text(
        `${index + 1}. ${category.name} (${category.score}/100)`,
        15,
        y
      );
      y += 6;
      doc.text(lines, 18, y);
      y += lines.length * 6 + 2;
    });

    doc.setFont('helvetica', 'bold');
    ensureSpace(8);
    doc.text('Strengths:', 15, y);
    y += 8;
    doc.setFont('helvetica', 'normal');
    feedback.strengths.forEach((point) => {
      ensureSpace(6);
      doc.text(`• ${point}`, 18, y);
      y += 6;
    });

    y += 6;
    doc.setFont('helvetica', 'bold');
    ensureSpace(8);
    doc.text('Areas for Improvement:', 15, y);
    y += 8;
    doc.setFont('helvetica', 'normal');
    feedback.areasForImprovement.forEach((point) => {
      const lines = doc.splitTextToSize(`• ${point}`, 180);
      ensureSpace(lines.length * 6);
      doc.text(lines, 18, y);
      y += lines.length * 6;
    });

    // Footer on the last page
    y = 280;
    doc.setDrawColor(200);
    doc.setLineWidth(0.2);
    doc.line(15, y, 195, y);
    doc.setFontSize(10);
    doc.text(
      '© 2025 Alpha-Care · Built with ❤ by Team Alpha-Care',
      105,
      y + 7,
      { align: 'center' }
    );

    doc.save(`${interviewTitle.replace(/\s+/g, '_')}_Feedback.pdf`);
  };

  return (
    <Button className='btn-primary' onClick={handleDownloadPDF}>
      Download PDF
    </Button>
  );
};

export default DownloadFeedbackPDF;
