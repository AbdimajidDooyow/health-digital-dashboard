import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { DashboardSummary } from "@/models/health-record";

interface ExportResult {
  fileName: string;
  contentType: string;
  data: Uint8Array;
}

const MARGIN = 40;
const KPI_SPACING = 18;
const TEXT_COLOR = rgb(0.12, 0.12, 0.12);
const MUTED = rgb(0.2, 0.2, 0.2);
const BORDER = rgb(0.82, 0.82, 0.82);
const ACCENT = rgb(0.23, 0.35, 0.6);

function formatPct(value: number | null) {
  if (value === null) return "n/a";
  const pct = value * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

export async function buildMonthlyPdf(
  summary: DashboardSummary,
  monthLabel: string,
): Promise<ExportResult> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const dateLabel = new Date().toISOString().split("T")[0];

  let y = 792 - MARGIN;

  // Title
  page.drawText(`Health Dashboard Summary (${monthLabel})`, {
    x: MARGIN,
    y,
    size: 16,
    font: bold,
    color: TEXT_COLOR,
  });

  // Logo placeholder
  page.drawRectangle({
    x: 612 - MARGIN - 96,
    y: y - 12,
    width: 96,
    height: 28,
    borderColor: BORDER,
    borderWidth: 1,
  });
  page.drawText("NGO Logo", {
    x: 612 - MARGIN - 78,
    y: y - 4,
    size: 10,
    font,
    color: MUTED,
  });
  y -= 28;

  // KPI block
  const { totals, kpis } = summary;
  const kpiLines = [
    `Consultations: ${totals.consultations} (${formatPct(kpis.deltas.consultations)} vs prev)` ,
    `Under 5: ${totals.underFive} (${formatPct(kpis.deltas.underFive)} vs prev)` ,
    `Female: ${totals.femalePatients} (${formatPct(kpis.deltas.femalePatients)} vs prev)` ,
    `Male: ${totals.malePatients} (${formatPct(kpis.deltas.malePatients)} vs prev)` ,
  ];

  kpiLines.forEach((line) => {
    page.drawText(line, {
      x: MARGIN,
      y,
      size: 11,
      font,
      color: MUTED,
    });
    y -= KPI_SPACING;
  });

  y -= 12;

  // Data quality flags
  const { missingMonths, anomalyFlags } = summary.dataQuality;
  page.drawText("Data Quality", {
    x: MARGIN,
    y,
    size: 12,
    font: bold,
    color: TEXT_COLOR,
  });
  y -= 16;

  if (missingMonths.length === 0 && anomalyFlags.length === 0) {
    page.drawText("No gaps or anomalies detected.", {
      x: MARGIN,
      y,
      size: 11,
      font,
      color: MUTED,
    });
    y -= 18;
  } else {
    missingMonths.forEach((month) => {
      page.drawText(`Missing month: ${month}`, {
        x: MARGIN,
        y,
        size: 11,
        font,
        color: rgb(0.5, 0.3, 0),
      });
      y -= 16;
    });
    anomalyFlags.forEach((flag) => {
      page.drawText(flag, {
        x: MARGIN,
        y,
        size: 11,
        font,
        color: rgb(0.6, 0.1, 0.1),
      });
      y -= 16;
    });
  }

  y -= 12;

  // Simple chart for consultations by month
  page.drawText("Monthly Consultations", {
    x: MARGIN,
    y,
    size: 12,
    font: bold,
    color: TEXT_COLOR,
  });
  y -= 14;

  const chartHeight = 140;
  const chartWidth = 532;
  const chartX = MARGIN;
  const chartY = y - chartHeight;

  page.drawRectangle({
    x: chartX,
    y: chartY,
    width: chartWidth,
    height: chartHeight,
    borderColor: BORDER,
    borderWidth: 1,
  });

  const months = summary.months;
  if (months.length > 0) {
    const maxConsultations = Math.max(
      ...months.map((m) => m.metrics.consultations),
      1,
    );
    const barWidth = chartWidth / Math.max(months.length * 1.6, 1);
    const gap = barWidth * 0.6;

    months.forEach((entry, index) => {
      const barHeight = (entry.metrics.consultations / maxConsultations) * (chartHeight - 20);
      const x = chartX + 10 + index * (barWidth + gap);
      const barY = chartY + 10;
      page.drawRectangle({
        x,
        y: barY,
        width: barWidth,
        height: barHeight,
        color: ACCENT,
      });
      page.drawText(entry.month, {
        x,
        y: chartY - 10,
        size: 8,
        font,
        color: MUTED,
      });
    });
  }

  y = chartY - 32;

  // Clinics table (top 8)
  page.drawText("Clinics (top)", {
    x: MARGIN,
    y,
    size: 12,
    font: bold,
    color: TEXT_COLOR,
  });
  y -= 16;

  const clinics = summary.byClinic.slice(0, 8);
  clinics.forEach((clinic) => {
    page.drawText(
      `${clinic.clinicName} — consults: ${clinic.consultations}, records: ${clinic.recordCount}`,
      {
        x: MARGIN,
        y,
        size: 10,
        font,
        color: MUTED,
      },
    );
    y -= 14;
  });

  // Footer
  const footerY = MARGIN - 12;
  page.drawLine({
    start: { x: MARGIN, y: footerY + 8 },
    end: { x: 612 - MARGIN, y: footerY + 8 },
    color: BORDER,
    thickness: 1,
  });
  page.drawText(`Generated: ${dateLabel}  •  Source: Health Digital Dashboard`, {
    x: MARGIN,
    y: footerY,
    size: 9,
    font,
    color: MUTED,
  });

  const pdfBytes = await pdf.save();
  return {
    fileName: `health-dashboard-summary-${monthLabel}.pdf`,
    contentType: "application/pdf",
    data: pdfBytes,
  };
}
