import { SCHEMA_VERSION } from "./learning-context";

/** 持久化结构变更说明（配合 AppState.schemaVersion） */
export const SCHEMA_CHANGELOG: {
  version: number;
  date: string;
  notes: string[];
}[] = [
  {
    version: 7,
    date: "2026-07",
    notes: [
      "persist key morelife-one-v7",
      "vaults / demoUndoStack / 身份命名职业化",
    ],
  },
  {
    version: 8,
    date: "2026-07-31",
    notes: [
      "显式 schemaVersion 字段",
      "LifeInstance.nextLessonPrompt（趋势→明日课题）",
      "打卡卡可 promote 到自建库",
    ],
  },
];

export function currentSchemaVersion() {
  return SCHEMA_VERSION;
}
