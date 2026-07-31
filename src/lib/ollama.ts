const OLLAMA_BASE = process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434";

/** 文本任务默认模型（可单独配置更轻量 instruct） */
export const OLLAMA_TEXT_MODEL =
  process.env.OLLAMA_TEXT_MODEL ??
  process.env.OLLAMA_MODEL ??
  "qwen3-vl:8b-instruct";

/** 多模态 / 读图任务 */
export const OLLAMA_VL_MODEL =
  process.env.OLLAMA_VL_MODEL ??
  process.env.OLLAMA_MODEL ??
  "qwen3-vl:8b-instruct";

/** @deprecated 兼容旧引用，等同文本模型 */
export const OLLAMA_MODEL = OLLAMA_TEXT_MODEL;

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type OllamaChatOptions = {
  temperature?: number;
  model?: string;
  /** vision = VL 模型，默认 text */
  modality?: "text" | "vision";
};

function pickModel(options?: OllamaChatOptions) {
  if (options?.model) return options.model;
  return options?.modality === "vision" ? OLLAMA_VL_MODEL : OLLAMA_TEXT_MODEL;
}

export async function ollamaChat(
  messages: ChatMessage[],
  options?: OllamaChatOptions
): Promise<string> {
  const model = pickModel(options);
  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      options: {
        temperature: options?.temperature ?? 0.6,
      },
      messages,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama 调用失败 (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    message?: { content?: string };
    response?: string;
  };
  const content = data.message?.content ?? data.response ?? "";
  return content.trim();
}

/** 流式输出：逐 token / 片段 yield */
export async function* ollamaChatStream(
  messages: ChatMessage[],
  options?: OllamaChatOptions
): AsyncGenerator<string> {
  const model = pickModel(options);
  const res = await fetch(`${OLLAMA_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: true,
      options: {
        temperature: options?.temperature ?? 0.6,
      },
      messages,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Ollama 流式调用失败 (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.body) throw new Error("Ollama 未返回流");

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const json = JSON.parse(trimmed) as {
          message?: { content?: string };
          done?: boolean;
        };
        const piece = json.message?.content;
        if (piece) yield piece;
      } catch {
        /* skip partial */
      }
    }
  }
}

export async function ollamaPing(): Promise<{
  ok: boolean;
  model: string;
  textModel: string;
  vlModel: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${OLLAMA_BASE}/api/tags`);
    if (!res.ok) {
      return {
        ok: false,
        model: OLLAMA_TEXT_MODEL,
        textModel: OLLAMA_TEXT_MODEL,
        vlModel: OLLAMA_VL_MODEL,
        error: `HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { models?: { name: string }[] };
    const names = data.models?.map((m) => m.name) ?? [];
    const found = names.includes(OLLAMA_TEXT_MODEL);
    return {
      ok: found,
      model: OLLAMA_TEXT_MODEL,
      textModel: OLLAMA_TEXT_MODEL,
      vlModel: OLLAMA_VL_MODEL,
      error: found
        ? undefined
        : `未找到文本模型 ${OLLAMA_TEXT_MODEL}，当前有：${names.join(", ")}`,
    };
  } catch (e) {
    return {
      ok: false,
      model: OLLAMA_TEXT_MODEL,
      textModel: OLLAMA_TEXT_MODEL,
      vlModel: OLLAMA_VL_MODEL,
      error: e instanceof Error ? e.message : "无法连接 Ollama",
    };
  }
}
