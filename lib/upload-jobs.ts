import crypto from "node:crypto";
import { invalidateSummaryCache } from "@/lib/aggregation";
import { parseUploadFiles } from "@/lib/csv";
import { logError, logEvent } from "@/lib/observability";
import { ingestParsedFiles, type DuplicateMode, type UploadIngestResult } from "@/lib/upload";

export interface PreparedUploadFile {
  fileName: string;
  buffer: ArrayBuffer;
  type?: string;
}

export type UploadJobStatus = "pending" | "running" | "succeeded" | "failed";

export interface UploadJob {
  id: string;
  status: UploadJobStatus;
  createdAt: number;
  updatedAt: number;
  result?: UploadIngestResult;
  error?: string;
  durationMs?: number;
}

const jobs = new Map<string, UploadJob>();

function createJobId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Math.random().toString(36).slice(2);
}

async function runJob(
  jobId: string,
  files: PreparedUploadFile[],
  onDuplicate: DuplicateMode,
  uploader: string,
) {
  const job = jobs.get(jobId);
  if (!job) return;

  job.status = "running";
  job.updatedAt = Date.now();

  const startedAt = Date.now();

  try {
    const fileObjects = files.map(
      (item) => new File([item.buffer], item.fileName, { type: item.type ?? "application/octet-stream" }),
    );

    const parsed = await parseUploadFiles(fileObjects);
    const erroredFiles = parsed.filter((item) => item.errors.length > 0);
    if (erroredFiles.length > 0) {
      throw new Error("Validation failed for one or more files.");
    }
    const rowsProcessed = parsed.reduce((sum, item) => sum + item.rowCount, 0);

    if (rowsProcessed === 0) {
      throw new Error("The uploaded files have no data rows.");
    }

    const result = await ingestParsedFiles(parsed, onDuplicate, uploader);

    invalidateSummaryCache();

    job.result = result;
    job.status = "succeeded";
    job.durationMs = Date.now() - startedAt;
    job.updatedAt = Date.now();

    logEvent("upload_job_completed", {
      jobId,
      mode: "async",
      rowsProcessed,
      insertedCount: result.insertedCount,
      skippedCount: result.skippedCount,
      duplicatesFound: result.duplicatesFound,
      durationMs: job.durationMs,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload job failed.";
    job.error = message;
    job.status = "failed";
    job.durationMs = Date.now() - startedAt;
    job.updatedAt = Date.now();

    logError("upload_job_failed", error, { jobId, durationMs: job.durationMs });
  }
}

export function enqueueUploadJob(
  files: PreparedUploadFile[],
  onDuplicate: DuplicateMode,
  uploader = "anonymous",
): UploadJob {
  const id = createJobId();
  const now = Date.now();
  const job: UploadJob = {
    id,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };

  jobs.set(id, job);

  // Defer processing to keep the request path fast.
  setTimeout(() => runJob(id, files, onDuplicate, uploader), 0);

  return job;
}

export function getUploadJob(jobId: string): UploadJob | undefined {
  return jobs.get(jobId);
}
