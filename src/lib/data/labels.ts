import type { AttrKey } from "../types";

export const ATTR_LABELS: Record<AttrKey, string> = {
  logic: "逻辑",
  sense: "网感",
  grit: "抗压",
  create: "创意",
  comms: "表达",
};

export const TRACK_LABELS = {
  ai: "AI 赛道",
  media: "自媒体",
  commerce: "跨境电商",
  design: "设计创意",
  tech: "硬核技术",
} as const;
