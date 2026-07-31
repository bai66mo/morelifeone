/** 知识卡片展示去重：避免标题 / 要点 / 正文同一句话出现多次 */

export function cleanCardTitle(title: string) {
  return title
    .replace(/\s*[·•]\s*线\s*[AB]\s*$/i, "")
    .replace(/\s*线\s*[AB]\s*$/i, "")
    .trim();
}

function norm(s: string) {
  return s.replace(/\s+/g, "").toLowerCase();
}

function firstLine(body: string) {
  return (
    body
      .split(/\n+/)
      .map((l) => l.trim())
      .find(Boolean) || ""
  );
}

/** 正文是否已覆盖标题（相同、标题是截断、或「问题：标题」） */
export function bodyCoversTitle(title: string, body: string) {
  const t = cleanCardTitle(title);
  const b = body.trim();
  if (!t) return true;
  const nt = norm(t);
  const nb = norm(b);
  if (!nt) return true;
  if (nb === nt) return true;
  if (nb.startsWith(nt)) return true;
  if (nb.startsWith(norm(`问题：${t}`)) || nb.startsWith(norm(`问题:${t}`))) {
    return true;
  }
  // 标题是正文前 36 字截断
  const head = norm(firstLine(b)).slice(0, 36);
  if (head && (head === nt || nt.startsWith(head) || head.startsWith(nt))) {
    return true;
  }
  return false;
}

export function focusLineFromBody(body: string) {
  const lines = body
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const hit = lines.find((l) =>
    /步骤|聚焦|今天|规则|核心|要点|命名/.test(l)
  );
  const text = (hit || lines[0] || "").replace(/^[#*\-\d.、\s]+/, "");
  return text.length > 28 ? `${text.slice(0, 28)}…` : text;
}

export function resolveCardDisplay(title: string, body: string) {
  const t = cleanCardTitle(title);
  const b = body.trim();
  const showTitle = Boolean(t) && !bodyCoversTitle(t, b);
  const focus = focusLineFromBody(b);
  const nf = norm(focus.replace(/…$/, ""));
  const showFocus =
    Boolean(focus) &&
    nf !== norm(t) &&
    nf !== norm(firstLine(b)).slice(0, nf.length) &&
    !norm(firstLine(b)).startsWith(nf);
  return { title: t, body: b, showTitle, focus, showFocus };
}
