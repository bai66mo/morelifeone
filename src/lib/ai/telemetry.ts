import type { AiAction } from "./types";

export type AiTelemetry = {
  action: AiAction | string;
  ok: boolean;
  ms: number;
  chars?: number;
  stage?: string;
  model?: string;
  error?: string;
};

/** 服务端可观测性：结构化日志，便于排查卡顿与失败 stage */
export function logAiTelemetry(t: AiTelemetry) {
  const line = JSON.stringify({
    kind: "morelife.ai",
    ...t,
    at: new Date().toISOString(),
  });
  if (t.ok) console.info(line);
  else console.warn(line);
}
