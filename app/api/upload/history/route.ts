import { NextResponse } from "next/server";
import { getCollection } from "@/lib/db";
import { UPLOAD_AUDIT_COLLECTION, type UploadAuditDocument } from "@/models/upload-audit";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limitParam = Number(searchParams.get("limit") ?? 25);
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 200) : 25;

  const collection = await getCollection<UploadAuditDocument>(UPLOAD_AUDIT_COLLECTION);
  const items = await collection
    .find({}, { sort: { createdAt: -1 }, limit })
    .toArray();

  const history = items.map((item) => ({
    id: item._id?.toString?.() ?? "",
    createdAt: item.createdAt,
    insertedCount: item.insertedCount,
    skippedCount: item.skippedCount,
    duplicatesFound: item.duplicatesFound,
    onDuplicate: item.onDuplicate,
    files: item.files,
    monthsTouched: item.monthsTouched ?? [],
    clinicsTouched: item.clinicsTouched ?? [],
  }));

  return NextResponse.json({ items: history });
}
