import type { Document } from "mongodb";

export const UPLOAD_AUDIT_COLLECTION = "upload_audit";

export interface UploadAuditFile {
  fileName: string;
  rowCount: number;
  insertedCount: number;
  skippedCount: number;
  errors: string[];
}

export interface UploadAuditDocument extends Document {
  files: UploadAuditFile[];
  insertedCount: number;
  skippedCount: number;
  duplicatesFound: number;
  onDuplicate: "skip" | "overwrite" | "append";
  createdAt: Date;
  uploader: string;
  monthsTouched: string[];
  clinicsTouched: string[];
}
