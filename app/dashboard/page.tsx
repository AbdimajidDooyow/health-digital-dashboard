import Link from "next/link";
import { getDashboardSummary } from "@/lib/aggregation";
import { Button } from "@/components/ui/button";
import { HighContrastToggle } from "@/components/high-contrast-toggle";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams?:
    | {
    month?: string | string[];
    clinic?: string | string[];
    year?: string | string[];
      }
    | Promise<{ month?: string | string[]; clinic?: string | string[]; year?: string | string[] }>;
}

export default async function DashboardPage({ searchParams = {} }: DashboardPageProps = {}) {
  const resolvedParams = await Promise.resolve(searchParams);

  const normalize = (value: unknown) => {
    if (Array.isArray(value)) return value[0];
    if (typeof value === "string") return value;
    return undefined;
  };

  const getParam = (key: "month" | "clinic" | "year") => {
    // If Next hands us URLSearchParams, use .get
    if (typeof URLSearchParams !== "undefined" && resolvedParams instanceof URLSearchParams) {
      return normalize(resolvedParams.get(key) ?? undefined);
    }

    const source = resolvedParams as Record<string, unknown> | undefined;
    if (!source || typeof source !== "object") return undefined;
    return normalize(source[key]);
  };

  const filters = {
    month: getParam("month"),
    clinic: getParam("clinic"),
    year: getParam("year"),
  };

  const summaryPromise = getDashboardSummary(filters);
  const baselinePromise = filters.month || filters.clinic || filters.year
    ? getDashboardSummary()
    : summaryPromise;

  const [summary, baseline] = await Promise.all([summaryPromise, baselinePromise]);
  const monthsOptions = baseline.months.map((m) => m.month);
  const yearOptions = Array.from(new Set(monthsOptions.map((m) => m.slice(0, 4)))).sort();

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-slate-900">
      <section className="mx-auto w-full max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Dashboard</h1>
            <p className="text-sm text-slate-600">
              Executive summary of uploaded clinic health records.
            </p>
            {(filters.month || filters.clinic) && (
              <p className="text-xs text-slate-500 mt-1">
                Showing {filters.clinic ? `clinic: ${filters.clinic}` : "all clinics"}
                {filters.month ? ` · month: ${filters.month}` : " · all months"}
                {filters.year ? ` · year: ${filters.year}` : ""}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <HighContrastToggle />
            <div className="flex gap-2">
              <Button asChild variant="outline">
                <Link href="/api/reports/monthly?format=pdf">Export PDF</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/api/reports/monthly?format=xlsx">Export Excel</Link>
              </Button>
            </div>
          </div>
        </div>

        <form className="rounded-lg border border-slate-200 bg-white p-4" method="get" action="/dashboard">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex flex-col gap-1">
              <label htmlFor="year" className="text-xs font-medium text-slate-600">
                Year
              </label>
              <select
                id="year"
                name="year"
                defaultValue={filters.year ?? ""}
                className="min-h-[40px] rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ring"
              >
                <option value="">All years</option>
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="month" className="text-xs font-medium text-slate-600">
                Month (YYYY-MM)
              </label>
              <select
                id="month"
                name="month"
                defaultValue={filters.month ?? ""}
                className="min-h-[40px] rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ring"
              >
                <option value="">All months</option>
                {monthsOptions.map((month) => (
                  <option key={month} value={month}>
                    {month}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="clinic" className="text-xs font-medium text-slate-600">
                Clinic (optional)
              </label>
              <input
                id="clinic"
                name="clinic"
                defaultValue={filters.clinic ?? ""}
                placeholder="Clinic name"
                className="min-h-[40px] w-56 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-ring"
              />
            </div>

            <div className="flex gap-2">
              <Button type="submit" variant="default">
                Apply filters
              </Button>
              <Button type="button" asChild variant="ghost">
                <Link href="/dashboard">Clear</Link>
              </Button>
            </div>
          </div>
        </form>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">Clinics</p>
            <p className="mt-2 text-2xl font-semibold">{summary.clinicCount}</p>
          </article>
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
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-base font-semibold">What changed vs last month</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-slate-700">
              {([
                ["Consultations", summary.kpis.deltas.consultations],
                ["Under 5", summary.kpis.deltas.underFive],
                ["Female", summary.kpis.deltas.femalePatients],
                ["Male", summary.kpis.deltas.malePatients],
              ] as const).map(([label, delta]) => (
                <div key={label} className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
                  <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-semibold">
                    {delta === null ? "n/a" : `${(delta * 100).toFixed(1)}%`}
                  </p>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-base font-semibold">Data quality</h2>
            {summary.dataQuality.missingMonths.length === 0 &&
            summary.dataQuality.anomalyFlags.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No gaps or anomalies detected.</p>
            ) : (
              <div className="mt-3 space-y-3 text-sm">
                {summary.dataQuality.missingMonths.length > 0 && (
                  <div>
                    <p className="font-medium text-slate-700">Missing months</p>
                    <p className="text-slate-600">
                      {summary.dataQuality.missingMonths.join(", ")}
                    </p>
                  </div>
                )}
                {summary.dataQuality.anomalyFlags.length > 0 && (
                  <div>
                    <p className="font-medium text-slate-700">Anomalies</p>
                    <ul className="list-disc space-y-1 pl-4 text-slate-600">
                      {summary.dataQuality.anomalyFlags.map((flag, index) => (
                        <li key={index}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </article>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-base font-semibold">Monthly trend</h2>
            {summary.months.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No data yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {summary.months.map((month) => (
                  <li key={month.month} className="space-y-1">
                    <div className="flex items-center justify-between text-slate-700">
                      <span>{month.month}</span>
                      <span className="text-slate-600">
                        {month.metrics.consultations} consults · {month.recordCount} records
                      </span>
                    </div>
                    <div className="h-2 w-full rounded bg-slate-100">
                      <div
                        className="h-2 rounded bg-slate-400"
                        style={{
                          width: `${
                            Math.min(
                              100,
                              (month.metrics.consultations /
                                Math.max(...summary.months.map((m) => m.metrics.consultations), 1)) *
                                100,
                            ).toFixed(1)
                          }%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-base font-semibold">Top clinics</h2>
            {summary.byClinic.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No uploaded data yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {summary.byClinic.slice(0, 6).map((clinic) => (
                  <li
                    key={clinic.clinicName}
                    className="flex items-center justify-between rounded border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <Link
                      href={`/clinics/${encodeURIComponent(clinic.clinicName)}`}
                      className="text-slate-800 underline-offset-4 hover:underline"
                    >
                      {clinic.clinicName}
                    </Link>
                    <span className="text-slate-600">
                      {clinic.consultations} consults
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-base font-semibold">By clinic</h2>
          {summary.byClinic.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No uploaded data yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-2 pr-4 font-medium">Clinic</th>
                    <th className="py-2 pr-4 font-medium">Records</th>
                    <th className="py-2 pr-4 font-medium">Consultations</th>
                    <th className="py-2 pr-4 font-medium">Under 5</th>
                    <th className="py-2 pr-4 font-medium">Female</th>
                    <th className="py-2 font-medium">Male</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.byClinic.map((clinic) => (
                    <tr key={clinic.clinicName} className="border-t border-slate-100">
                      <td className="py-2 pr-4">
                        <Link
                          href={`/clinics/${encodeURIComponent(clinic.clinicName)}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {clinic.clinicName}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">{clinic.recordCount}</td>
                      <td className="py-2 pr-4">{clinic.consultations}</td>
                      <td className="py-2 pr-4">{clinic.underFive}</td>
                      <td className="py-2 pr-4">{clinic.femalePatients}</td>
                      <td className="py-2">{clinic.malePatients}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
