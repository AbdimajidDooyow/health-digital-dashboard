import Link from "next/link";
import { ArrowUpRight, CalendarClock } from "lucide-react";
import { getCollection } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { UPLOAD_AUDIT_COLLECTION, type UploadAuditDocument } from "@/models/upload-audit";
export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getUploadHistory(limit = 50) {
  const collection = await getCollection<UploadAuditDocument>(UPLOAD_AUDIT_COLLECTION);
  const items = await collection
    .find({}, { sort: { createdAt: -1 }, limit })
    .toArray();

  return items.map((item) => ({
    id: item._id?.toString?.() ?? "",
    createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : undefined,
    insertedCount: item.insertedCount,
    skippedCount: item.skippedCount,
    duplicatesFound: item.duplicatesFound,
    onDuplicate: item.onDuplicate,
    files: item.files,
    monthsTouched: item.monthsTouched ?? [],
    clinicsTouched: item.clinicsTouched ?? [],
  }));
}

export default async function UploadHistoryPage() {
  const history = await getUploadHistory();

  const formatDate = (iso?: string) => {
    if (!iso) return "--";
    const safe = iso.length >= 16 ? iso : new Date(iso).toISOString();
    // YYYY-MM-DD HH:MM UTC
    return `${safe.slice(0, 10)} ${safe.slice(11, 16)} UTC`;
  };

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-slate-900">
      <section className="mx-auto w-full max-w-5xl space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Upload history</h1>
            <p className="text-sm text-slate-600">Recent ingest attempts with quick links to dashboards.</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard" className="flex items-center gap-1">
              View dashboard
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        {history.length === 0 ? (
          <p className="text-sm text-slate-600">No uploads yet.</p>
        ) : (
          <div className="space-y-3">
            {history.map((item) => {
              const createdText = formatDate(item.createdAt);
              const monthFilter = item.monthsTouched?.[0];
              const clinicFilter = item.clinicsTouched?.[0];
              const dashboardHref = `/dashboard${monthFilter || clinicFilter ? `?${new URLSearchParams({ ...(monthFilter ? { month: monthFilter } : {}), ...(clinicFilter ? { clinic: clinicFilter } : {}) }).toString()}` : ""}`;

              return (
                <article
                  key={item.id}
                  className="rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <CalendarClock className="h-4 w-4" />
                      <span>{createdText}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{item.onDuplicate}</Badge>
                      <Badge variant="outline">+{item.insertedCount} inserted</Badge>
                      {item.skippedCount > 0 && <Badge variant="outline">{item.skippedCount} skipped</Badge>}
                      {item.duplicatesFound > 0 && (
                        <Badge variant="destructive" className="bg-amber-50 text-amber-900 border-amber-200">
                          {item.duplicatesFound} duplicates
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-sm text-slate-700">
                    {item.monthsTouched?.length > 0 && (
                      <div className="flex items-center gap-1">
                        <span className="text-slate-500">Months:</span>
                        <span>{item.monthsTouched.join(", ")}</span>
                      </div>
                    )}
                    {item.clinicsTouched?.length > 0 && (
                      <div className="flex items-center gap-1">
                        <span className="text-slate-500">Clinics:</span>
                        <span className="line-clamp-1">{item.clinicsTouched.join(", ")}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 space-y-1 text-sm text-slate-700">
                    <p className="text-slate-500">Files</p>
                    <ul className="grid gap-1 sm:grid-cols-2 md:grid-cols-3">
                      {item.files.map((file) => (
                        <li key={file.fileName} className="rounded border border-slate-100 bg-slate-50 px-3 py-2">
                          <p className="font-medium text-slate-800">{file.fileName}</p>
                          <p className="text-xs text-slate-600">
                            {file.rowCount} rows · +{file.insertedCount} inserted · {file.skippedCount} skipped
                          </p>
                          {file.errors.length > 0 && (
                            <p className="text-xs text-amber-700">{file.errors.join(", ")}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="default">
                      <Link href={dashboardHref} className="flex items-center gap-1">
                        View dashboard
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href="/dashboard">All data</Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
