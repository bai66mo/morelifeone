export type AiAction =
  | "companion"
  | "companion_chat"
  | "companion_insight"
  | "companion_week"
  | "coach_note"
  | "rewrite_outdated"
  | "organize_paste"
  | "trend"
  | "trend_chat"
  | "trend_action"
  | "trend_whatif"
  | "daily_brief"
  | "week_summary"
  | "daily_review"
  | "ping";

export type AiPayload = Record<string, unknown>;

export type AiResult = {
  ok: boolean;
  error?: string;
  model?: string;
  text?: string;
  summary?: string;
  note?: { title?: string; body?: string; tags?: string[] } | null;
  task?: {
    title?: string;
    body?: string;
    kind?: string;
    tags?: string[];
  } | null;
};
