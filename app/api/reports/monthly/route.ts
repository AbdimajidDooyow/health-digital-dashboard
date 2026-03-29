import { NextResponse } from "next/server";
import { getDashboardSummary } from "@/lib/aggregation";
import { buildMonthlyExcel } from "@/lib/export/excel";
import { buildMonthlyPdf } from "@/lib/export/pdf";

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") ?? undefined;
  const clinic = searchParams.get("clinic") ?? undefined;
  const year = searchParams.get("year") ?? undefined;
  const format = (searchParams.get("format") ?? "pdf").toLowerCase();

  try {
    const summary = await getDashboardSummary({ month, clinic, year });
    const labelParts = [clinic ?? "all-clinics", month ?? "all-months"];
    const label = labelParts
      .map((part) => part.replace(/\s+/g, "-").toLowerCase())
      .join("-");

    if (format === "xlsx" || format === "excel") {
      const result = buildMonthlyExcel(summary, label);
      return new Response(Buffer.from(result.data), {
        status: 200,
        headers: {
          "Content-Type": result.contentType,
          "Content-Disposition": `attachment; filename=${result.fileName}`,
        },
      });
    }

    if (format === "pdf") {
      const result = await buildMonthlyPdf(summary, label);
      return new Response(Buffer.from(result.data), {
        status: 200,
        headers: {
          "Content-Type": result.contentType,
          "Content-Disposition": `attachment; filename=${result.fileName}`,
        },
      });
    }

    return badRequest("Invalid format. Use pdf or xlsx.");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate report.";
    const isBadRequest = message.toLowerCase().includes("invalid month");
    return NextResponse.json(
      { error: message },
      { status: isBadRequest ? 400 : 500 },
    );
  }
}
