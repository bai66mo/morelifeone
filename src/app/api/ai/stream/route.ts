import { ollamaChatStream, OLLAMA_TEXT_MODEL } from "@/lib/ollama";
import { buildStreamMessages } from "@/lib/ai/messages";
import { logAiTelemetry } from "@/lib/ai/telemetry";
import type { AiAction } from "@/lib/ai/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  const t0 = Date.now();
  try {
    const body = (await req.json()) as {
      action: AiAction;
      payload?: Record<string, unknown>;
    };
    const built = buildStreamMessages(body.action, body.payload ?? {});
    if (!built) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "该动作不支持流式，请用 /api/ai",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const stream = new ReadableStream({
      async start(controller) {
        const enc = new TextEncoder();
        let chars = 0;
        try {
          for await (const chunk of ollamaChatStream(built.messages, {
            temperature: built.temperature,
          })) {
            chars += chunk.length;
            controller.enqueue(enc.encode(chunk));
          }
          logAiTelemetry({
            action: body.action,
            ok: true,
            ms: Date.now() - t0,
            chars,
            model: OLLAMA_TEXT_MODEL,
            stage: "stream_done",
          });
          controller.close();
        } catch (e) {
          logAiTelemetry({
            action: body.action,
            ok: false,
            ms: Date.now() - t0,
            chars,
            model: OLLAMA_TEXT_MODEL,
            stage: "stream_error",
            error: e instanceof Error ? e.message : "stream failed",
          });
          controller.error(e);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Model": OLLAMA_TEXT_MODEL,
      },
    });
  } catch (e) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: e instanceof Error ? e.message : "stream 失败",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
