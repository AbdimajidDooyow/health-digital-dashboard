import { NextResponse } from "next/server";
import { invalidateSummaryCache } from "@/lib/aggregation";
import { parseUploadFiles } from "@/lib/csv";
import { logError, logEvent } from "@/lib/observability";
import { enqueueUploadJob, getUploadJob, type PreparedUploadFile } from "@/lib/upload-jobs";
import { ingestParsedFiles, type DuplicateMode } from "@/lib/upload";

function errorResponse(error: unknown, status = 400) {
  const message = error instanceof Error ? error.message : "Request failed.";
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get("jobId");

  if (!jobId) {
    return NextResponse.json({ error: "jobId is required." }, { status: 400 });
  }

  const job = getUploadJob(jobId);
  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  return NextResponse.json({
    id: job.id,
    status: job.status,
    result: job.result,
    error: job.error,
    durationMs: job.durationMs,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
  });
}

export async function POST(request: Request) {
  const startedAt = Date.now();

  try {
    const formData = await request.formData();
    const onDuplicateRaw = (formData.get("onDuplicate") ?? "skip").toString().toLowerCase();
    const onDuplicate: DuplicateMode = ["skip", "overwrite", "append"].includes(
      onDuplicateRaw as DuplicateMode,
    )
      ? (onDuplicateRaw as DuplicateMode)
      : "skip";

    const url = new URL(request.url);
    const isAsync =
      url.searchParams.get("async") === "1" ||
      (formData.get("async")?.toString() ?? "") === "1";

    const fileEntries = formData.getAll("files");
    const singleFallback = formData.get("file");
    const allFiles = [
      ...fileEntries.filter((entry): entry is File => entry instanceof File),
      ...(singleFallback instanceof File ? [singleFallback] : []),
    ];

    if (allFiles.length === 0) {
      return NextResponse.json({ error: "At least one file is required." }, { status: 400 });
    }

    if (isAsync) {
      const preparedFiles: PreparedUploadFile[] = await Promise.all(
        allFiles.map(async (file) => ({
          fileName: file.name,
          buffer: await file.arrayBuffer(),
          type: file.type,
        })),
      );

      const job = enqueueUploadJob(preparedFiles, onDuplicate, "anonymous");

      logEvent("upload_job_enqueued", {
        jobId: job.id,
        fileCount: preparedFiles.length,
        onDuplicate,
      });

      return NextResponse.json({ jobId: job.id, status: job.status }, { status: 202 });
    }

    const parsed = await parseUploadFiles(allFiles);

    const erroredFiles = parsed.filter((item) => item.errors.length > 0);
    if (erroredFiles.length > 0) {
      return NextResponse.json(
        {
          error: "Validation failed for one or more files.",
          files: erroredFiles,
        },
        { status: 400 },
      );
    }

    const totalRecords = parsed.reduce((sum, item) => sum + item.rowCount, 0);
    if (totalRecords === 0) {
      return NextResponse.json(
        { error: "The uploaded files have no data rows." },
        { status: 400 },
      );
    }

    const ingestResult = await ingestParsedFiles(parsed, onDuplicate, "anonymous");

    // Always invalidate summaries so the next view reflects this upload, even if duplicates were skipped.
    invalidateSummaryCache();

    logEvent("upload_ingest_completed", {
      mode: "sync",
      durationMs: Date.now() - startedAt,
      rowsProcessed: totalRecords,
      insertedCount: ingestResult.insertedCount,
      skippedCount: ingestResult.skippedCount,
      duplicatesFound: ingestResult.duplicatesFound,
    });

    return NextResponse.json(
      {
        insertedCount: ingestResult.insertedCount,
        skippedCount: ingestResult.skippedCount,
        duplicatesFound: ingestResult.duplicatesFound,
        files: ingestResult.files,
        monthsTouched: ingestResult.monthsTouched,
      },
      { status: 201 },
    );
  } catch (error) {
    logError("upload_ingest_failed", error, { durationMs: Date.now() - startedAt });
    return errorResponse(error);
  }
}
