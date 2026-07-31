function decodeEntities(s: string) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCharCode(parseInt(h, 16))
    );
}

export function extractPage(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitle = html.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
  );
  const title = decodeEntities(
    (ogTitle?.[1] || titleMatch?.[1] || "网页笔记")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120)
  );

  let cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(nav|footer|header|aside|form)[\s\S]*?<\/\1>/gi, " ");

  const article =
    cleaned.match(/<article[\s\S]*?<\/article>/i)?.[0] ||
    cleaned.match(/<main[\s\S]*?<\/main>/i)?.[0] ||
    cleaned;

  const text = decodeEntities(
    article
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim()
  );

  return { title, text: text.slice(0, 14000) };
}

export function looksLikeWall(title: string, text: string): string | null {
  const sample = `${title}\n${text.slice(0, 800)}`;
  if (
    /验证码|安全验证|请登录|请先登录|登录后查看|开通VIP|付费阅读|完整内容.*购买|captcha|Access Denied|Just a moment/i.test(
      sample
    )
  ) {
    return "页面像登录墙/验证码/付费页，没有拿到可读正文。";
  }
  const chinese = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  if (text.length >= 80 && chinese < 40 && text.length < 400) {
    return "提取结果几乎没有中文正文，可能是动态渲染页面。";
  }
  return null;
}
