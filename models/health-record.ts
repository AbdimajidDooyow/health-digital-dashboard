import type { Document } from "mongodb";

export const HEALTH_RECORDS_COLLECTION = "health_records";

export interface HealthMetrics {
  consultations: number;
  underFive: number;
  femalePatients: number;
  malePatients: number;
}

export interface HealthRecordInput {
  clinicName: string;
  reportingMonth: string;
  metrics: HealthMetrics;
}

export interface HealthRecordDocument extends HealthRecordInput, Document {
  createdAt: Date;
  updatedAt: Date;
}

export interface DashboardSummary {
  totals: HealthMetrics;
  clinicCount: number;
  monthlyRecordCount: number;
  byClinic: Array<HealthMetrics & { clinicName: string; recordCount: number }>;
  months: MonthSeries[];
  kpis: KpiSummary;
  dataQuality: DataQualitySummary;
}

export interface MonthSeries {
  month: string; // YYYY-MM
  metrics: HealthMetrics;
  recordCount: number;
}

export interface KpiSummary {
  latestMonth?: string;
  previousMonth?: string;
  deltas: {
    consultations: number | null;
    underFive: number | null;
    femalePatients: number | null;
    malePatients: number | null;
  };
}

export interface DataQualitySummary {
  missingMonths: string[];
  anomalyFlags: string[];
}

export interface SummaryFilters {
  month?: string;
  clinic?: string;
  year?: string;
}

const REPORTING_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const YEAR_REGEX = /^\d{4}$/;

export function validateReportingMonth(value: string): boolean {
  return REPORTING_MONTH_REGEX.test(value);
}

export function validateYear(value: string): boolean {
  return YEAR_REGEX.test(value);
}
