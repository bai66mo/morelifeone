const KEY = "morelife-companion-memory";

export type CompanionMemoryMap = Record<
  string,
  { text: string; updatedAt: string }
>;

export function loadCompanionMemories(): CompanionMemoryMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    return JSON.parse(raw) as CompanionMemoryMap;
  } catch {
    return {};
  }
}

export function saveCompanionMemory(instanceId: string, text: string) {
  const all = loadCompanionMemories();
  all[instanceId] = { text: text.trim(), updatedAt: new Date().toISOString() };
  localStorage.setItem(KEY, JSON.stringify(all));
}

export function getCompanionMemory(instanceId: string): string {
  return loadCompanionMemories()[instanceId]?.text ?? "";
}

/** 打开 App 时的主动提醒文案 */
export function proactiveNudge(input: {
  daysSinceCard: number | null;
  nextLesson?: string | null;
  memory?: string;
}): string | null {
  if (input.nextLesson?.trim()) {
    return `你还有未完成的课题：「${input.nextLesson.trim().slice(0, 40)}${input.nextLesson.length > 40 ? "…" : ""}」`;
  }
  if (input.daysSinceCard != null && input.daysSinceCard >= 3) {
    return `已经 ${input.daysSinceCard} 天没产卡了。今晚只做 15 分钟最小动作？`;
  }
  if (input.memory && /卡住|Memory|工具|评测/i.test(input.memory)) {
    return `我记得你之前卡在：${input.memory.slice(0, 48)}… 今天要不要碰一下？`;
  }
  return null;
}
