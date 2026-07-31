import type { Career } from "../types";

/** 复盘可选标签：按赛道默认，可按职业 id 覆盖 */
const BY_TRACK: Record<Career["track"], string[]> = {
  ai: [
    "PromptEngineering",
    "Memory",
    "LangChain",
    "Agent",
    "RAG",
    "评测",
    "工具调用",
    "工程化",
    "调试",
    "其他",
  ],
  media: [
    "选题",
    "标题开头",
    "内容日历",
    "完播率",
    "互动转化",
    "账号定位",
    "视觉封面",
    "合规标识",
    "复盘数据",
    "其他",
  ],
  commerce: [
    "选品",
    "详情页",
    "投放",
    "转化漏斗",
    "客服话术",
    "履约物流",
    "复购",
    "差评处理",
    "经营报表",
    "其他",
  ],
  design: [
    "信息架构",
    "线框",
    "视觉规范",
    "交互流程",
    "组件复用",
    "可用性",
    "设计评审",
    "原型",
    "案例沉淀",
    "其他",
  ],
  tech: [
    "架构",
    "API",
    "性能",
    "可观测",
    "测试",
    "部署",
    "安全",
    "成本优化",
    "文档",
    "其他",
  ],
};

const BY_CAREER: Record<string, string[]> = {
  "xiaohongshu-ops": [
    "选题",
    "笔记结构",
    "封面标题",
    "标签搜索",
    "种草转化",
    "私域引流",
    "数据复盘",
    "矩阵号",
    "合规",
    "其他",
  ],
  "agent-engineer": [
    "Agent",
    "ToolCalling",
    "Memory",
    "LangChain",
    "评测",
    "兜底策略",
    "Prompt",
    "调试",
    "其他",
  ],
  "rag-engineer": [
    "切分",
    "向量检索",
    "召回评测",
    "引用溯源",
    "降噪",
    "拒答",
    "RAG",
    "其他",
  ],
};

export function tagsForCareer(
  careerId: string | undefined,
  track?: Career["track"]
): string[] {
  if (careerId && BY_CAREER[careerId]) return BY_CAREER[careerId];
  if (track && BY_TRACK[track]) return BY_TRACK[track];
  return BY_TRACK.ai;
}
