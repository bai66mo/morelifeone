import { NextResponse } from "next/server";
import { scrapeAndSummarize } from "@/lib/scrape/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string };
    const result = await scrapeAndSummarize(body.url ?? "");
    if (!result.ok) {
      const status =
        result.stage === "validate"
          ? 400
          : result.stage === "blocked" || result.stage === "extract"
            ? 422
            : result.stage === "fetch"
              ? 502
              : 500;
      return NextResponse.json(result, { status });
    }
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "总结失败",
        stage: "unknown",
      },
      { status: 500 }
    );
  }
}
