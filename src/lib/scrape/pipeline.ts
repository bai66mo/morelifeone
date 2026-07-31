import { ollamaChat, OLLAMA_MODEL } from "@/lib/ollama";
import { blockedHostReason, isHttpUrl } from "./url";
import { extractPage, looksLikeWall } from "./extract";

export type ScrapeResult =
  | {
      ok: true;
      title: string;
      markdown: string;
      sourceUrl: string;
      pageTitle: string;
      scrapedChars: number;
      model: string;
      stage: "done";
    }
  | {
      ok: false;
      error: string;
      stage: string;
      sourceUrl?: string;
      pageTitle?: string;
      scrapedChars?: number;
      httpStatus?: number;
    };

export async function scrapeAndSummarize(rawUrl: string): Promise<ScrapeResult> {
  const url = isHttpUrl(rawUrl);
  if (!url) {
    return { ok: false, error: "请提供有效的 http(s) 链接", stage: "validate" };
  }

  const blocked = blockedHostReason(url);
  if (blocked) {
    return { ok: false, error: blocked, stage: "blocked", sourceUrl: url };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  let html = "";
  let httpStatus = 0;
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      },
      redirect: "follow",
    });
    httpStatus = res.status;
    if (!res.ok) {
      return {
        ok: false,
        error: `抓取失败 HTTP ${res.status}`,
        stage: "fetch",
        sourceUrl: url,
        httpStatus,
      };
    }
    const ctype = res.headers.get("content-type") || "";
    if (ctype && !/text\/html|application\/xhtml|text\/plain/i.test(ctype)) {
      return {
        ok: false,
        error: `不支持的内容类型：${ctype}`,
        stage: "fetch",
        sourceUrl: url,
      };
    }
    html = await res.text();
  } catch (e) {
    return {
      ok: false,
      error:
        e instanceof Error && e.name === "AbortError"
          ? "抓取超时（20s）。该站可能屏蔽服务器访问，请换公开页面或手动粘贴正文。"
          : `无法访问该链接：${e instanceof Error ? e.message : "网络错误"}`,
      stage: "fetch",
      sourceUrl: url,
    };
  } finally {
    clearTimeout(timer);
  }

  const { title, text } = extractPage(html);
  const wall = looksLikeWall(title, text);
  if (wall) {
    return {
      ok: false,
      error: `${wall}（页标题「${title}」，提取约 ${text.length} 字）`,
      stage: "extract",
      pageTitle: title,
      scrapedChars: text.length,
      sourceUrl: url,
    };
  }
  if (text.length < 120) {
    return {
      ok: false,
      error: `未能提取到足够正文（仅 ${text.length} 字，HTTP ${httpStatus}）。可能是登录墙或前端渲染页面。`,
      stage: "extract",
      pageTitle: title,
      scrapedChars: text.length,
      sourceUrl: url,
    };
  }

  let markdown = "";
  try {
    markdown = await ollamaChat(
      [
        {
          role: "system",
          content: `你是知识笔记整理助手。阅读网页正文，输出 Markdown 笔记。
要求：
1）第一行用一级标题写笔记标题（可基于网页标题精炼）
2）写「核心摘要」一段（80-150字）
3）列出 3 个核心结论（有序列表）
4）若有关键概念/步骤，用二级标题展开；代码用 fenced code block 保留
5）语气客观、干货优先，不要广告语，不要说「作为AI」
6）不要在末尾重复粘贴原文全文
7）不要自己添加来源链接（系统会附上）`,
        },
        {
          role: "user",
          content: `网页标题：${title}
原文 URL：${url}

正文（已由服务器真实抓取，共 ${text.length} 字）：
${text}`,
        },
      ],
      { temperature: 0.35 }
    );
  } catch (e) {
    return {
      ok: false,
      error: `正文已抓取 ${text.length} 字，但本地模型总结失败：${
        e instanceof Error ? e.message : "Ollama 错误"
      }`,
      stage: "summarize",
      pageTitle: title,
      scrapedChars: text.length,
      sourceUrl: url,
    };
  }

  const cleanedMd = markdown
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  if (!cleanedMd || cleanedMd.length < 20) {
    return {
      ok: false,
      error: `已抓取 ${text.length} 字正文，但模型返回空内容。请确认 Ollama 与模型 ${OLLAMA_MODEL} 正常。`,
      stage: "summarize",
      pageTitle: title,
      scrapedChars: text.length,
      sourceUrl: url,
    };
  }

  const finalBody = `${cleanedMd}

---

> 已真实抓取约 **${text.length}** 字正文，由本地模型（${OLLAMA_MODEL}）整理。

📎 来源：${url}
`;

  const titleFromMd = cleanedMd.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const noteTitle = (titleFromMd || title || "网页笔记").slice(0, 100);

  return {
    ok: true,
    title: noteTitle,
    markdown: finalBody,
    sourceUrl: url,
    pageTitle: title,
    scrapedChars: text.length,
    model: OLLAMA_MODEL,
    stage: "done",
  };
}
