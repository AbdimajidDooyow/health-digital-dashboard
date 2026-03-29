import { NextResponse } from "next/server";
import { getDashboardSummary } from "@/lib/aggregation";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ?? undefined;
    const clinic = searchParams.get("clinic") ?? undefined;
    const year = searchParams.get("year") ?? undefined;

    const summary = await getDashboardSummary({ month, clinic, year });
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load dashboard summary.";
    const isBadRequest = message.toLowerCase().includes("invalid month");
    return NextResponse.json(
      { error: message },
      { status: isBadRequest ? 400 : 500 },
    );
  }
}
