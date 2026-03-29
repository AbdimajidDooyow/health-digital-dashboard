import { getCollection } from "@/lib/db";
import {
  DashboardSummary,
  DataQualitySummary,
  HEALTH_RECORDS_COLLECTION,
  HealthMetrics,
  HealthRecordDocument,
  KpiSummary,
  MonthSeries,
  SummaryFilters,
  validateReportingMonth,
  validateYear,
} from "@/models/health-record";
import type { Filter } from "mongodb";

const ZERO_METRICS: HealthMetrics = {
  consultations: 0,
  underFive: 0,
  femalePatients: 0,
  malePatients: 0,
};

type CacheKey = string;

const CACHE_TTL_MS = 5 * 60 * 1000; // five minutes
const ENABLE_SUMMARY_CACHE = false;

const summaryCache = new Map<CacheKey, { createdAt: number; value: DashboardSummary }>();

function summaryCacheKey(filters: SummaryFilters): CacheKey {
  const month = filters.month ?? "all";
  const clinic = filters.clinic ?? "all";
  const year = filters.year ?? "all";
  return `${month}::${clinic}::${year}`;
}

function getCachedSummary(key: CacheKey): DashboardSummary | undefined {
  const entry = summaryCache.get(key);
  if (!entry) return undefined;
  const isExpired = Date.now() - entry.createdAt > CACHE_TTL_MS;
  if (isExpired) {
    summaryCache.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCachedSummary(key: CacheKey, value: DashboardSummary) {
  summaryCache.set(key, { createdAt: Date.now(), value });
}

export function invalidateSummaryCache(target?: SummaryFilters) {
  if (!target || (!target.month && !target.clinic)) {
    summaryCache.clear();
    return;
  }

  const key = summaryCacheKey(target);
  summaryCache.delete(key);
}

function addMetrics(target: HealthMetrics, source: HealthMetrics) {
  target.consultations += source.consultations;
  target.underFive += source.underFive;
  target.femalePatients += source.femalePatients;
  target.malePatients += source.malePatients;
}

function monthKeyToDate(key: string): Date {
  const [year, month] = key.split("-").map(Number);
  return new Date(year, month - 1, 1);
}

function enumerateMonths(sortedMonths: string[]): string[] {
  if (sortedMonths.length < 2) return [];
  const missing: string[] = [];
  for (let index = 0; index < sortedMonths.length - 1; index += 1) {
    const current = monthKeyToDate(sortedMonths[index]);
    const next = monthKeyToDate(sortedMonths[index + 1]);
    const walker = new Date(current);
    walker.setMonth(walker.getMonth() + 1);

    while (walker < next) {
      const month = walker.getMonth() + 1;
      const normalized = `${walker.getFullYear()}-${month.toString().padStart(2, "0")}`;
      missing.push(normalized);
      walker.setMonth(walker.getMonth() + 1);
    }
  }
  return missing;
}

function computeKpis(months: MonthSeries[]): KpiSummary {
  if (months.length === 0) {
    return {
      latestMonth: undefined,
      previousMonth: undefined,
      deltas: {
        consultations: null,
        underFive: null,
        femalePatients: null,
        malePatients: null,
      },
    };
  }

  const latest = months[months.length - 1];
  const previous = months.length > 1 ? months[months.length - 2] : undefined;

  const ratio = (latestValue: number, previousValue?: number) => {
    if (previousValue === undefined || previousValue === 0) return null;
    return (latestValue - previousValue) / previousValue;
  };

  return {
    latestMonth: latest.month,
    previousMonth: previous?.month,
    deltas: {
      consultations: ratio(latest.metrics.consultations, previous?.metrics.consultations),
      underFive: ratio(latest.metrics.underFive, previous?.metrics.underFive),
      femalePatients: ratio(latest.metrics.femalePatients, previous?.metrics.femalePatients),
      malePatients: ratio(latest.metrics.malePatients, previous?.metrics.malePatients),
    },
  };
}

function computeDataQuality(months: MonthSeries[]): DataQualitySummary {
  const sortedKeys = months.map((entry) => entry.month).sort();
  const missingMonths = enumerateMonths(sortedKeys);

  const anomalyFlags: string[] = [];
  for (let index = 1; index < months.length; index += 1) {
    const current = months[index];
    const previous = months[index - 1];
    if (!previous) continue;
    const prevValue = previous.metrics.consultations;
    const currValue = current.metrics.consultations;
    if (prevValue === 0) continue;
    const ratio = currValue / prevValue;
    if (ratio >= 1.6) {
      anomalyFlags.push(
        `${current.month}: consultations spiked (${currValue} vs ${prevValue} prior month).`,
      );
    }
    if (ratio <= 0.4) {
      anomalyFlags.push(
        `${current.month}: consultations dropped (${currValue} vs ${prevValue} prior month).`,
      );
    }
  }

  return { missingMonths, anomalyFlags };
}

export async function getDashboardSummary(
  filters: SummaryFilters = {},
): Promise<DashboardSummary> {
  const cacheKey = summaryCacheKey(filters);
  if (ENABLE_SUMMARY_CACHE) {
    const cached = getCachedSummary(cacheKey);
    if (cached) return cached;
  }

  const collection = await getCollection<HealthRecordDocument>(
    HEALTH_RECORDS_COLLECTION,
  );

  const query: Filter<HealthRecordDocument> = {};

  if (filters.month) {
    if (!validateReportingMonth(filters.month)) {
      throw new Error("Invalid month filter. Use YYYY-MM.");
    }
    query.reportingMonth = filters.month;
  } else if (filters.year) {
    if (!validateYear(filters.year)) {
      throw new Error("Invalid year filter. Use YYYY.");
    }
    query.reportingMonth = { $regex: `^${filters.year}-\\d{2}$` } as never;
  }

  if (filters.clinic) {
    query.clinicName = filters.clinic;
  }

  const documents = await collection.find(query).toArray();

  const clinicsMap = new Map<
    string,
    HealthMetrics & {
      recordCount: number;
    }
  >();

  const totals = { ...ZERO_METRICS };
  const monthsMap = new Map<string, MonthSeries>();

  for (const document of documents) {
    addMetrics(totals, document.metrics);

    const currentClinic = clinicsMap.get(document.clinicName) ?? {
      ...ZERO_METRICS,
      recordCount: 0,
    };

    addMetrics(currentClinic, document.metrics);
    currentClinic.recordCount += 1;

    clinicsMap.set(document.clinicName, currentClinic);

    const monthEntry = monthsMap.get(document.reportingMonth) ?? {
      month: document.reportingMonth,
      metrics: { ...ZERO_METRICS },
      recordCount: 0,
    };

    addMetrics(monthEntry.metrics, document.metrics);
    monthEntry.recordCount += 1;
    monthsMap.set(document.reportingMonth, monthEntry);
  }

  const months = Array.from(monthsMap.values()).sort((left, right) =>
    left.month.localeCompare(right.month),
  );

  const kpis = computeKpis(months);
  const dataQuality = computeDataQuality(months);

  const summary = {
    totals,
    clinicCount: clinicsMap.size,
    monthlyRecordCount: documents.length,
    byClinic: Array.from(clinicsMap.entries())
      .map(([clinicName, values]) => ({ clinicName, ...values }))
      .sort((left, right) => left.clinicName.localeCompare(right.clinicName)),
    months,
    kpis,
    dataQuality,
  };

  if (ENABLE_SUMMARY_CACHE) {
    setCachedSummary(cacheKey, summary);
  }
  return summary;
}
