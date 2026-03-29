import * as XLSX from "xlsx";
import { DashboardSummary } from "@/models/health-record";

interface ExportResult {
  fileName: string;
  contentType: string;
  data: Uint8Array;
}

function metricsRow(label: string, metrics: DashboardSummary["totals"]) {
  return {
    Label: label,
    Consultations: metrics.consultations,
    Under5: metrics.underFive,
    Female: metrics.femalePatients,
    Male: metrics.malePatients,
  };
}

export function buildMonthlyExcel(
  summary: DashboardSummary,
  monthLabel: string,
): ExportResult {
  const workbook = XLSX.utils.book_new();

  // Summary sheet
  const summaryRows = [metricsRow("Total", summary.totals)];
  const summarySheet = XLSX.utils.json_to_sheet(summaryRows, {
    header: ["Label", "Consultations", "Under5", "Female", "Male"],
  });
  XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");

  // Monthly trend
  const trendRows = summary.months.map((entry) => ({
    Month: entry.month,
    Consultations: entry.metrics.consultations,
    Under5: entry.metrics.underFive,
    Female: entry.metrics.femalePatients,
    Male: entry.metrics.malePatients,
    Records: entry.recordCount,
  }));
  const trendSheet = XLSX.utils.json_to_sheet(trendRows, {
    header: ["Month", "Consultations", "Under5", "Female", "Male", "Records"],
  });
  XLSX.utils.book_append_sheet(workbook, trendSheet, "Monthly");

  // Clinics sheet
  const clinicRows = summary.byClinic.map((clinic) => ({
    Clinic: clinic.clinicName,
    Records: clinic.recordCount,
    Consultations: clinic.consultations,
    Under5: clinic.underFive,
    Female: clinic.femalePatients,
    Male: clinic.malePatients,
  }));
  const clinicSheet = XLSX.utils.json_to_sheet(clinicRows, {
    header: ["Clinic", "Records", "Consultations", "Under5", "Female", "Male"],
  });
  XLSX.utils.book_append_sheet(workbook, clinicSheet, "Clinics");

  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return {
    fileName: `health-dashboard-summary-${monthLabel}.xlsx`,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    data: new Uint8Array(buffer),
  };
}
