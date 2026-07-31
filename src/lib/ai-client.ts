"use client";

export type { AiAction } from "./ai/types";

import type { AiAction } from "./ai/types";

export async function callLocalAi<T = unknown>(
  action: AiAction,
  payload?: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; model?: string } & T> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  });
  const data = await res.json();
  return data;
}

/** 流式调用：onChunk 每次追加文本；返回完整字符串 */
export async function streamLocalAi(
  action: AiAction,
  payload: Record<string, unknown> | undefined,
  onChunk: (text: string, full: string) => void
): Promise<{ ok: boolean; text: string; error?: string }> {
  const res = await fetch("/api/ai/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  });
  if (!res.ok) {
    let error = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      error = j.error || error;
    } catch {
      /* ignore */
    }
    return { ok: false, text: "", error };
  }
  const reader = res.body?.getReader();
  if (!reader) return { ok: false, text: "", error: "无流" };
  const decoder = new TextDecoder();
  let full = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const piece = decoder.decode(value, { stream: true });
    full += piece;
    onChunk(piece, full);
  }
  return { ok: true, text: full };
}
