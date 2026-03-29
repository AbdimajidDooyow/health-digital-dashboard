"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { parseUploadFiles, type ParsedFileResult } from "@/lib/csv";
import { HighContrastToggle } from "@/components/high-contrast-toggle";

type UploadStatus = "idle" | "validating" | "uploading" | "success" | "error";

interface UploadResponseFile {
  fileName: string;
  rowCount: number;
  insertedCount: number;
  skippedCount: number;
  errors: string[];
}

interface UploadResponse {
  insertedCount?: number;
  skippedCount?: number;
  duplicatesFound?: number;
  files?: UploadResponseFile[];
  error?: string;
}

export default function HomePage() {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [validation, setValidation] = useState<ParsedFileResult[]>([]);
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onDuplicate, setOnDuplicate] = useState<"skip" | "overwrite" | "append">("skip");

  const totalRows = useMemo(
    () => validation.reduce((sum, file) => sum + file.rowCount, 0),
    [validation],
  );

  const hasErrors = validation.some((file) => file.errors.length > 0);

  const handleFiles = async (files: FileList | null) => {
    setMessage(null);
    setError(null);
    if (!files || files.length === 0) {
      setSelectedFiles([]);
      setValidation([]);
      return;
    }

    const asArray = Array.from(files);
    setSelectedFiles(asArray);
    setStatus("validating");
    try {
      const results = await parseUploadFiles(asArray);
      setValidation(results);
      setStatus("idle");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Validation failed.";
      setValidation([]);
      setStatus("error");
      setError(msg);
    }
  };

  const handleSubmit = async () => {
    setMessage(null);
    setError(null);

    if (selectedFiles.length === 0) {
      setError("Please choose at least one file.");
      return;
    }

    if (hasErrors) {
      setError("Fix validation issues before uploading.");
      return;
    }

    const formData = new FormData();
    selectedFiles.forEach((file) => formData.append("files", file));
    formData.append("onDuplicate", onDuplicate);

    setStatus("uploading");
    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data: UploadResponse = await response.json();
      if (!response.ok) {
        const msg = data?.error ?? "Upload failed.";
        setError(msg);
        setStatus("error");
        return;
      }

      setMessage(
        `Inserted ${data.insertedCount ?? 0} records. Skipped ${data.skippedCount ?? 0}. Duplicates found ${data.duplicatesFound ?? 0}.`,
      );
      setStatus("success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      setError(msg);
      setStatus("error");
    }
  };

  return (
    <main className="min-h-screen bg-white px-6 py-10 text-slate-900">
      <section className="mx-auto w-full max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Clinic Data Upload</h1>
            <p className="max-w-2xl text-sm text-slate-600">
              Upload monthly health records from clinic teams. Supports CSV, Excel, and ZIP (multiple CSV/XLSX).
            </p>
          </div>
          <HighContrastToggle />
        </div>

        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
          <div className="space-y-2">
            <label htmlFor="upload-file" className="text-sm font-medium">
              Data files (CSV/XLSX/ZIP)
            </label>
            <input
              id="upload-file"
              name="files"
              type="file"
              multiple
              accept=".csv,.xls,.xlsx,.zip"
              onChange={(e) => handleFiles(e.target.files)}
              className="block w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
            <p className="text-xs text-slate-500">
              ZIP files will be expanded; only CSV/XLSX entries are processed.
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium">Duplicate handling</label>
            <div className="flex flex-col gap-2 text-sm text-slate-700 sm:flex-row sm:items-center">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="dup"
                  value="skip"
                  checked={onDuplicate === "skip"}
                  onChange={() => setOnDuplicate("skip")}
                />
                Skip existing (default)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="dup"
                  value="overwrite"
                  checked={onDuplicate === "overwrite"}
                  onChange={() => setOnDuplicate("overwrite")}
                />
                Overwrite existing
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="dup"
                  value="append"
                  checked={onDuplicate === "append"}
                  onChange={() => setOnDuplicate("append")}
                />
                Append duplicates
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-700">
            <span className="rounded-full bg-slate-100 px-3 py-1">
              Files: {selectedFiles.length}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1">
              Rows (validated): {totalRows}
            </span>
            {status === "validating" && <span>Validating…</span>}
            {status === "uploading" && <span>Uploading…</span>}
          </div>

          {validation.length > 0 && (
            <div className="rounded border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="font-medium text-slate-700">Validation results</p>
              <ul className="mt-2 space-y-2">
                {validation.map((file) => (
                  <li key={file.fileName} className="rounded bg-white px-3 py-2">
                    <div className="flex justify-between text-slate-800">
                      <span>{file.fileName}</span>
                      <span>{file.rowCount} rows</span>
                    </div>
                    {file.errors.length > 0 ? (
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-red-600">
                        {file.errors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-emerald-700">Headers and data look good.</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          {message && <p className="text-sm text-emerald-700">{message}</p>}

          <div className="flex gap-3">
            <Button onClick={handleSubmit} disabled={status === "uploading" || status === "validating"}>
              {status === "uploading" ? "Uploading…" : "Upload"}
            </Button>
            <Button asChild variant="outline">
              <Link href="/dashboard">View dashboard</Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
