import { jsPDF } from 'jspdf';
import { itemStatusLabel, outcomeLabel } from './inspection.ts';
import type { ReportDetail } from '../types.ts';

function formatDateFr(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(iso));
}

function formatShortDateFr(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}

function fileNameForReport(report: ReportDetail): string {
  const safePlate = report.vehiclePlateSnapshot.replace(/[^A-Z0-9-]/gi, '_');
  const dateTag = new Date(report.createdAt).toISOString().slice(0, 10);
  return `Tour_de_parc_${safePlate}_${dateTag}_#${report.id}.pdf`;
}

type Rgb = [number, number, number];

function outcomePalette(outcome: string): {
  bg: Rgb;
  border: Rgb;
  accent: Rgb;
  text: Rgb;
} {
  if (outcome === 'non_conforme') {
    return {
      bg: [254, 242, 242],
      border: [252, 165, 165],
      accent: [220, 38, 38],
      text: [153, 27, 27],
    };
  }
  if (outcome === 'anomalie_mineure') {
    return {
      bg: [255, 251, 235],
      border: [252, 211, 77],
      accent: [217, 119, 6],
      text: [146, 64, 14],
    };
  }
  return {
    bg: [236, 253, 245],
    border: [110, 231, 183],
    accent: [5, 150, 105],
    text: [6, 95, 70],
  };
}

function statusChipPalette(status: string): {
  bg: Rgb;
  text: Rgb;
  rowBg?: Rgb;
} {
  if (status === 'critical') {
    return {
      bg: [254, 226, 226],
      text: [185, 28, 28],
      rowBg: [255, 247, 247],
    };
  }
  if (status === 'minor') {
    return {
      bg: [254, 243, 199],
      text: [180, 83, 9],
      rowBg: [255, 251, 239],
    };
  }
  if (status === 'ok') {
    return {
      bg: [220, 252, 231],
      text: [21, 128, 61],
    };
  }
  return {
    bg: [241, 245, 249],
    text: [71, 85, 105],
  };
}

export function buildReportPdfDocument(report: ReportDetail): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 16;

  const drawContinuationHeader = () => {
    doc.setFillColor(248, 250, 252);
    doc.rect(0, 0, pageWidth, 13, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.line(0, 13, pageWidth, 13);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Tour de parc', margin, 8.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(
      `${report.vehiclePlateSnapshot}  ·  ${report.vehicleNameSnapshot}  ·  Rapport #${report.id}`,
      pageWidth - margin,
      8.5,
      { align: 'right' },
    );
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 18) {
      doc.addPage();
      drawContinuationHeader();
      y = 21;
    }
  };

  // =========================================================================
  // 1. HERO HEADER BAND
  // =========================================================================
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, 0, pageWidth, 34, 'F');

  // Crisp blue bottom accent rule
  doc.setFillColor(37, 99, 235); // Blue 600
  doc.rect(0, 34, pageWidth, 1.4, 'F');

  // Title & Subtitle on left
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('Tour de parc', margin, 14.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Fiche d’inspection véhicule  ·  Rapport n° ${report.id}`, margin, 21.5);

  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Réalisé le ${formatDateFr(report.createdAt)}`, margin, 27.5);

  // French-style License Plate Plaque on right
  const plateBoxW = 46;
  const plateBoxH = 14;
  const plateBoxX = pageWidth - margin - plateBoxW;
  const plateBoxY = 10;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(plateBoxX, plateBoxY, plateBoxW, plateBoxH, 2, 2, 'FD');

  // Blue European left band
  doc.setFillColor(29, 78, 216);
  doc.roundedRect(plateBoxX, plateBoxY, 5.5, plateBoxH, 1.5, 1.5, 'F');
  doc.rect(plateBoxX + 3.5, plateBoxY, 2, plateBoxH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(255, 255, 255);
  doc.text('F', plateBoxX + 2.75, plateBoxY + 11.2, { align: 'center' });

  // Plate number text
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(report.vehiclePlateSnapshot, plateBoxX + 5.5 + (plateBoxW - 5.5) / 2, plateBoxY + 9.4, {
    align: 'center',
  });

  // Vehicle type subtle label under plaque
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(report.vehicleTypeSnapshot.toUpperCase(), pageWidth - margin, 29, { align: 'right' });

  y = 42;

  // =========================================================================
  // 2. OUTCOME VERDICT BANNER
  // =========================================================================
  const verdictStyle = outcomePalette(report.outcome);
  doc.setFillColor(verdictStyle.bg[0], verdictStyle.bg[1], verdictStyle.bg[2]);
  doc.setDrawColor(verdictStyle.border[0], verdictStyle.border[1], verdictStyle.border[2]);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, 13, 2.5, 2.5, 'FD');

  // Status indicator circle
  doc.setFillColor(verdictStyle.accent[0], verdictStyle.accent[1], verdictStyle.accent[2]);
  doc.circle(margin + 6.5, y + 6.5, 2.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(verdictStyle.text[0], verdictStyle.text[1], verdictStyle.text[2]);
  doc.text(outcomeLabel(report.outcome), margin + 12, y + 7.7);

  const compliancePct =
    report.totalPoints > 0
      ? Math.round(((report.okCount + report.naCount) / report.totalPoints) * 100)
      : 100;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`${compliancePct}% conforme`, pageWidth - margin - 4, y + 7.7, { align: 'right' });

  y += 18;

  // =========================================================================
  // 3. 4 KPI SUMMARY CARDS
  // =========================================================================
  const kpiGap = 3.5;
  const kpiW = (contentWidth - kpiGap * 3) / 4;
  const kpiH = 17;
  const kpis: Array<{ label: string; value: string; color: Rgb }> = [
    { label: 'POINTS CONTRÔLÉS', value: String(report.totalPoints), color: [15, 23, 42] },
    { label: 'CONFORMES', value: String(report.okCount), color: [5, 150, 105] },
    { label: 'ANOMALIES MINEURES', value: String(report.minorCount), color: [180, 83, 9] },
    { label: 'DÉFAUTS CRITIQUES', value: String(report.criticalCount), color: [185, 28, 28] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (kpiW + kpiGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, kpiW, kpiH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 3.5, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.value, x + 3.5, y + 13.5);
  });

  y += kpiH + 6;

  // =========================================================================
  // 4. STRUCTURED VEHICLE & CONTROL INFO CARD
  // =========================================================================
  const infoCardH = 31;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, infoCardH, 2.5, 2.5, 'FD');

  // Card header strip
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentWidth, 7.5, 2.5, 2.5, 'F');
  doc.rect(margin, y + 4.5, contentWidth, 3, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y + 7.5, margin + contentWidth, y + 7.5);

  // Vertical center divider
  const midX = margin + contentWidth / 2;
  doc.line(midX, y, midX, y + infoCardH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text('INFORMATIONS VÉHICULE', margin + 4, y + 5);
  doc.text('DÉTAILS DU CONTRÔLE', midX + 4, y + 5);

  const drawField = (label: string, value: string, x: number, rowY: number, maxW: number) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, rowY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const clipped = doc.splitTextToSize(value || '—', maxW)[0];
    doc.text(clipped, x, rowY + 4.2);
  };

  const colW = contentWidth / 2 - 8;
  drawField('Nom / Parc', report.vehicleNameSnapshot, margin + 4, y + 12.5, colW);
  drawField(
    'Catégorie & Plaque',
    `${report.vehicleTypeSnapshot}  ·  ${report.vehiclePlateSnapshot}`,
    margin + 4,
    y + 22.5,
    colW,
  );

  drawField('Chauffeur', report.driverNameSnapshot, midX + 4, y + 12.5, colW / 2 + 12);
  drawField(
    'Kilométrage',
    report.odometer !== null ? `${report.odometer.toLocaleString('fr-FR')} km` : 'Non applicable',
    midX + 4,
    y + 22.5,
    colW / 2 - 2,
  );
  drawField(
    'Attelage associé',
    report.coupledPlate || 'Aucun',
    midX + 4 + colW / 2 + 4,
    y + 22.5,
    colW / 2 - 4,
  );

  y += infoCardH + 6;

  // =========================================================================
  // 5. GENERAL NOTES CALLOUT (if present)
  // =========================================================================
  if (report.generalNotes) {
    const noteLines = doc.splitTextToSize(report.generalNotes, contentWidth - 10);
    const boxH = 10 + noteLines.length * 4.3;
    ensureSpace(boxH + 4);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, boxH, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text('OBSERVATIONS GÉNÉRALES DU CHAUFFEUR', margin + 4.5, y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(noteLines, margin + 4.5, y + 10.5);

    y += boxH + 6;
  }

  // =========================================================================
  // 6. FULL CHECKLIST GROUPED BY CATEGORY + PHOTOS
  // =========================================================================
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Détail complet des points contrôlés', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`${report.items.length} points vérifiés`, pageWidth - margin, y, { align: 'right' });
  y += 5;

  // Group items by category to show counts per section
  const categoryCounts = new Map<string, number>();
  for (const item of report.items) {
    categoryCounts.set(item.category, (categoryCounts.get(item.category) || 0) + 1);
  }

  let currentCategory = '';
  let rowInCategory = 0;

  for (let i = 0; i < report.items.length; i += 1) {
    const item = report.items[i];

    if (item.category !== currentCategory) {
      currentCategory = item.category;
      rowInCategory = 0;
      ensureSpace(16);

      if (i > 0) y += 2.5;

      // Section header bar
      doc.setFillColor(30, 41, 59); // Slate 800
      doc.roundedRect(margin, y, contentWidth, 7.5, 1.5, 1.5, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(255, 255, 255);
      doc.text(currentCategory, margin + 3.5, y + 5);

      const catCount = categoryCounts.get(currentCategory) || 0;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(203, 213, 225);
      doc.text(`${catCount} point${catCount > 1 ? 's' : ''}`, pageWidth - margin - 3.5, y + 5, {
        align: 'right',
      });

      y += 9;
    }

    const chip = statusChipPalette(item.status);
    const chipLabel = itemStatusLabel(item.status);
    const chipW = 34;
    const labelMaxW = contentWidth - chipW - 14;
    const labelLines = doc.splitTextToSize(item.label, labelMaxW);
    const noteLines = item.note ? doc.splitTextToSize(`Observation : ${item.note}`, contentWidth - 14) : [];

    const textBlockH = Math.max(labelLines.length * 4.3, 5.5) + (noteLines.length > 0 ? noteLines.length * 3.9 + 2.5 : 0);
    const rowH = textBlockH + 4.5;

    ensureSpace(rowH + 2);

    // Subtle zebra or anomaly highlight background
    if (chip.rowBg) {
      doc.setFillColor(chip.rowBg[0], chip.rowBg[1], chip.rowBg[2]);
      doc.rect(margin, y - 1, contentWidth, rowH, 'F');
    } else if (rowInCategory % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 1, contentWidth, rowH, 'F');
    }

    // Point index
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(String(i + 1).padStart(2, '0'), margin + 2.5, y + 3.5);

    // Point label
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(labelLines, margin + 9.5, y + 3.5);

    // Status pill chip on right
    const chipX = pageWidth - margin - chipW - 1.5;
    const chipY = y + 0.3;
    doc.setFillColor(chip.bg[0], chip.bg[1], chip.bg[2]);
    doc.roundedRect(chipX, chipY, chipW, 5.4, 1.5, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(chip.text[0], chip.text[1], chip.text[2]);
    doc.text(chipLabel, chipX + chipW / 2, chipY + 3.8, { align: 'center' });

    let nextY = y + Math.max(labelLines.length * 4.3, 5.5);

    if (noteLines.length > 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.2);
      doc.setTextColor(71, 85, 105);
      doc.text(noteLines, margin + 9.5, nextY + 1.8);
      nextY += noteLines.length * 3.9 + 2;
    }

    y = nextY + 3.5;
    rowInCategory += 1;

    // Embedded anomaly photos neatly framed below item
    if (item.photos && item.photos.length > 0) {
      const thumbW = 54;
      const thumbH = 40;
      const photoGap = 5;
      let col = 0;

      ensureSpace(thumbH + 10);
      let rowStartY = y + 1;

      for (let pIdx = 0; pIdx < item.photos.length; pIdx += 1) {
        const photo = item.photos[pIdx];
        if (col >= 3) {
          col = 0;
          rowStartY += thumbH + 8;
          y = rowStartY;
          ensureSpace(thumbH + 10);
          rowStartY = y;
        }

        const xPos = margin + 9.5 + col * (thumbW + photoGap);

        // Clean photo frame
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.35);
        doc.roundedRect(xPos - 0.8, rowStartY - 0.8, thumbW + 1.6, thumbH + 5.8, 1.5, 1.5, 'FD');

        try {
          const format = photo.mimeType === 'image/png' ? 'PNG' : 'JPEG';
          doc.addImage(photo.dataBase64, format, xPos, rowStartY, thumbW, thumbH, undefined, 'MEDIUM');
        } catch {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(148, 163, 184);
          doc.text('[Photo non lisible]', xPos + 4, rowStartY + 20);
        }

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(`Photo ${pIdx + 1} — Point #${i + 1}`, xPos + 1, rowStartY + thumbH + 3.5);

        col += 1;
      }

      y = rowStartY + thumbH + 8.5;
    }

    // Subtle hairline separator between points
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 0.5, pageWidth - margin, y - 0.5);
  }

  // =========================================================================
  // 7. SIGNATURE / VISA BLOCK
  // =========================================================================
  ensureSpace(32);
  y += 6;

  const sigGap = 6;
  const sigW = (contentWidth - sigGap) / 2;
  const sigH = 24;

  // Left: Chauffeur
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, sigW, sigH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('VISA CHAUFFEUR', margin + 4, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(report.driverNameSnapshot, margin + 4, y + 11.5);

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Validé le ${formatShortDateFr(report.createdAt)}`, margin + 4, y + 20.5);

  // Right: Gestionnaire / Atelier
  const sigRightX = margin + sigW + sigGap;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(sigRightX, y, sigW, sigH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('VISA GESTIONNAIRE / ATELIER', sigRightX + 4, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Date et signature :', sigRightX + 4, y + 20.5);

  // =========================================================================
  // 8. FOOTER WITH PAGE NUMBERS ON ALL PAGES
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Tour de parc  ·  ${report.vehicleNameSnapshot} (${report.vehiclePlateSnapshot})  ·  Rapport #${report.id}`,
      margin,
      pageHeight - 8,
    );
    doc.text(`Page ${p} / ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
  }

  return doc;
}

export function downloadReportPdf(report: ReportDetail): string {
  const doc = buildReportPdfDocument(report);
  const fileName = fileNameForReport(report);
  doc.save(fileName);
  return fileName;
}

export async function shareReportPdf(report: ReportDetail): Promise<'shared' | 'downloaded'> {
  const doc = buildReportPdfDocument(report);
  const fileName = fileNameForReport(report);
  const blob = doc.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      title: `Tour de parc — ${report.vehiclePlateSnapshot}`,
      text: `Tour de parc (${report.vehicleNameSnapshot} · ${report.vehiclePlateSnapshot}) — ${outcomeLabel(report.outcome)}`,
      files: [file],
    });
    return 'shared';
  }

  doc.save(fileName);
  return 'downloaded';
}
