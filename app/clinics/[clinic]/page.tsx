import Link from "next/link";
import { getDashboardSummary } from "@/lib/aggregation";
import { Button } from "@/components/ui/button";
import { HighContrastToggle } from "@/components/high-contrast-toggle";

interface ClinicPageProps {
  params: { clinic: string };
}

function toTitle(value: string) {
  return value.replace(/-/g, " ");
}

export default async function ClinicPage({ params }: ClinicPageProps) {
  const clinicName = decodeURIComponent(params.clinic);
  const summary = await getDashboardSummary({ clinic: clinicName });

  const maxConsults = Math.max(
    ...summary.months.map((m) => m.metrics.consultations),
    1,
  );

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-slate-900">
      <section className="mx-auto w-full max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">{toTitle(clinicName)}</h1>
            <p className="text-sm text-slate-600">
              Clinic detail view with history, KPIs, and exports scoped to this clinic.
            </p>
          </div>
          <div className="flex gap-2">
            <HighContrastToggle />
            <Button asChild variant="outline">
              <Link href={`/api/reports/monthly?format=pdf&clinic=${encodeURIComponent(clinicName)}`}>
                Export PDF
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/api/reports/monthly?format=xlsx&clinic=${encodeURIComponent(clinicName)}`}>
                Export Excel
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Records</p>
            <p className="mt-2 text-2xl font-semibold">{summary.monthlyRecordCount}</p>
          </article>
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Consultations</p>
            <p className="mt-2 text-2xl font-semibold">{summary.totals.consultations}</p>
          </article>
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Latest Month</p>
            <p className="mt-2 text-lg font-semibold">{summary.kpis.latestMonth ?? "n/a"}</p>
            <p className="text-xs text-slate-500">Prev: {summary.kpis.previousMonth ?? "n/a"}</p>
          </article>
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Data quality</p>
            <p className="mt-2 text-sm text-slate-700">
              Missing: {summary.dataQuality.missingMonths.length}
            </p>
            <p className="text-xs text-slate-500">
              Anomalies: {summary.dataQuality.anomalyFlags.length}
            </p>
          </article>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-base font-semibold">Monthly consultations</h2>
            {summary.months.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No data yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {summary.months.map((month) => (
                  <li key={month.month} className="space-y-1">
                    <div className="flex items-center justify-between text-slate-700">
                      <span>{month.month}</span>
                      <span className="text-slate-600">{month.metrics.consultations} consults</span>
                    </div>
                    <div className="h-2 w-full rounded bg-slate-100">
                      <div
                        className="h-2 rounded bg-slate-400"
                        style={{
                          width: `${Math.min(100, (month.metrics.consultations / maxConsults) * 100).toFixed(1)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-base font-semibold">Metrics summary</h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              <li className="flex justify-between">
                <span>Under 5</span>
                <span>{summary.totals.underFive}</span>
              </li>
              <li className="flex justify-between">
                <span>Female</span>
                <span>{summary.totals.femalePatients}</span>
              </li>
              <li className="flex justify-between">
                <span>Male</span>
                <span>{summary.totals.malePatients}</span>
              </li>
            </ul>
          </article>
        </div>

        <Button asChild variant="outline">
          <Link href="/dashboard">Back to dashboard</Link>
        </Button>
      </section>
    </main>
  );
}
