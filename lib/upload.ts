import { getCollection } from "@/lib/db";
import {
  HEALTH_RECORDS_COLLECTION,
  type HealthRecordDocument,
} from "@/models/health-record";
import {
  UPLOAD_AUDIT_COLLECTION,
  type UploadAuditDocument,
  type UploadAuditFile,
} from "@/models/upload-audit";
import type { ParsedFileResult } from "@/lib/csv";

export type DuplicateMode = "skip" | "overwrite" | "append";

export interface UploadIngestResult {
  insertedCount: number;
  skippedCount: number;
  duplicatesFound: number;
  files: UploadAuditFile[];
  monthsTouched: string[];
  clinicsTouched: string[];
}

export async function ingestParsedFiles(
  parsed: ParsedFileResult[],
  onDuplicate: DuplicateMode,
  uploader = "anonymous",
): Promise<UploadIngestResult> {
  const now = new Date();

  const docsWithFile = parsed.flatMap((fileResult) =>
    fileResult.records.map<HealthRecordDocument & { __fileName: string }>((record) => ({
      ...record,
      createdAt: now,
      updatedAt: now,
      __fileName: fileResult.fileName,
    })),
  );

  const monthsTouched = new Set<string>();
  const clinicsTouched = new Set<string>();

  const collection = await getCollection<HealthRecordDocument>(
    HEALTH_RECORDS_COLLECTION,
  );

  const keys = docsWithFile.map((doc) => `${doc.clinicName}__${doc.reportingMonth}`);
  const uniqueKeys = Array.from(new Set(keys));

  let existingKeys = new Set<string>();
  if (uniqueKeys.length > 0) {
    const pairs = uniqueKeys.map((key) => {
      const [clinicName, reportingMonth] = key.split("__");
      return { clinicName, reportingMonth };
    });
    const existing = await collection
      .find({ $or: pairs }, { projection: { clinicName: 1, reportingMonth: 1 } })
      .toArray();
    existingKeys = new Set(existing.map((doc) => `${doc.clinicName}__${doc.reportingMonth}`));
  }

  const duplicatesFound = existingKeys.size;

  let documentsToInsert: HealthRecordDocument[] = [];
  let skippedCount = 0;

  const perFileStats = new Map<string, UploadAuditFile>();
  parsed.forEach((file) => {
    perFileStats.set(file.fileName, {
      fileName: file.fileName,
      rowCount: file.rowCount,
      insertedCount: 0,
      skippedCount: 0,
      errors: file.errors,
    });
  });

  if (onDuplicate === "skip") {
    documentsToInsert = docsWithFile.filter((doc) => {
      const key = `${doc.clinicName}__${doc.reportingMonth}`;
      const isDuplicate = existingKeys.has(key);
      const stats = perFileStats.get(doc.__fileName);
      if (stats) {
        if (isDuplicate) {
          stats.skippedCount += 1;
        } else {
          stats.insertedCount += 1;
        }
      }
      if (isDuplicate) skippedCount += 1;
      return !isDuplicate;
    });
  } else {
    documentsToInsert = docsWithFile;
    docsWithFile.forEach((doc) => {
      const stats = perFileStats.get(doc.__fileName);
      if (stats) stats.insertedCount += 1;
    });
  }

  if (onDuplicate === "overwrite" && existingKeys.size > 0) {
    const pairs = Array.from(existingKeys).map((key) => {
      const [clinicName, reportingMonth] = key.split("__");
      return { clinicName, reportingMonth };
    });
    await collection.deleteMany({ $or: pairs });
  }

  if (documentsToInsert.length === 0) {
    return {
      insertedCount: 0,
      skippedCount,
      duplicatesFound,
      files: Array.from(perFileStats.values()),
      monthsTouched: [],
      clinicsTouched: [],
    };
  }

  const insertResult = await collection.insertMany(
    documentsToInsert.map(({ __fileName, ...doc }) => doc),
  );

  const insertedCount = insertResult.insertedCount;

  // Track scope of this upload regardless of duplicate handling
  docsWithFile.forEach((doc) => {
    monthsTouched.add(doc.reportingMonth);
    clinicsTouched.add(doc.clinicName);
  });

  // Audit trail
  const auditCollection = await getCollection<UploadAuditDocument>(
    UPLOAD_AUDIT_COLLECTION,
  );
  await auditCollection.insertOne({
    files: Array.from(perFileStats.values()),
    insertedCount,
    skippedCount,
    duplicatesFound,
    onDuplicate,
    createdAt: now,
    uploader,
    monthsTouched: Array.from(monthsTouched),
    clinicsTouched: Array.from(clinicsTouched),
  });

  return {
    insertedCount,
    skippedCount,
    duplicatesFound,
    files: Array.from(perFileStats.values()),
    monthsTouched: Array.from(monthsTouched),
    clinicsTouched: Array.from(clinicsTouched),
  };
}
