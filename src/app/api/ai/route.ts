import { NextResponse } from "next/server";
import { runAiAction } from "@/lib/ai/dispatch";
import type { AiAction } from "@/lib/ai/types";
import { OLLAMA_MODEL } from "@/lib/ollama";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action: AiAction;
      payload?: Record<string, unknown>;
    };
    const result = await runAiAction(body.action, body.payload ?? {});
    if (body.action === "ping") {
      return NextResponse.json(result);
    }
    if (result.ok === false && result.error === "未知 action") {
      return NextResponse.json(result, { status: 400 });
    }
    if (result.ok === false) {
      return NextResponse.json(result, { status: 500 });
    }
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "AI 调用失败",
        model: OLLAMA_MODEL,
      },
      { status: 500 }
    );
  }
}
