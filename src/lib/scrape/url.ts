export function isHttpUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** 明确无法用服务端 fetch 读正文的站点 */
export function blockedHostReason(url: string): string | null {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  const rules: { test: RegExp; reason: string }[] = [
    {
      test: /(^|\.)wenku\.baidu\.com$/i,
      reason:
        "百度文库有登录/付费墙，正文不在公开 HTML 里，服务端无法真实提取。请换公开网页（官方文档、博客、GitHub），或把正文复制粘贴进笔记后让 AI 整理。",
    },
    {
      test: /(^|\.)(pan|yun)\.baidu\.com$/i,
      reason: "百度网盘链接无法抓取文件正文。",
    },
    {
      test: /(^|\.)(docs|drive)\.google\.com$/i,
      reason:
        "Google Docs/Drive 需登录，无法直接抓取。请导出为公开网页或复制正文。",
    },
    {
      test: /(^|\.)(zhuanlan\.)?zhihu\.com$/i,
      reason:
        "知乎常拦爬虫并要登录，抓取结果不可靠。建议复制正文到笔记，或换公开来源。",
    },
  ];
  for (const r of rules) {
    if (r.test.test(host)) return r.reason;
  }
  return null;
}
