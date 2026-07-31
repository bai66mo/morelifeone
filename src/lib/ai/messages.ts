import type { ChatMessage } from "@/lib/ollama";
import type { AiAction, AiPayload } from "./types";

/** 可流式输出的动作及其 prompt（与 dispatch 对齐） */
export function buildStreamMessages(
  action: AiAction,
  payload: AiPayload
): { messages: ChatMessage[]; temperature: number } | null {
  const p = payload ?? {};

  if (action === "companion") {
    return {
      temperature: 0.7,
      messages: [
        {
          role: "system",
          content: `你是 MoreLife One 的 AI 学习伴侣。用 2-4 句中文开场，必须基于用户数据，不要说通用的「你好我是AI伴侣」。
规则：
1）先点名用户最近笔记/卡住点/今日是否复盘中的具体事实
2）再给一个今晚可做的微小建议（15-40 分钟量级）
3）语气按 MBTI 调整：T 讲步骤，F 讲感受，J 给计划，P 给灵活选项
4）禁止游戏黑话（经验值/副本），像懂他学习状态的学长`,
        },
        {
          role: "user",
          content: `称呼：${p.name ?? "旅人"}
职业身份：${p.career ?? "未选"}
目标：${p.goal ?? ""}
学习风格：${p.mbti ?? ""}（${p.mbtiAlias ?? ""}）
坚持天数：${p.studyDays ?? 0} · 笔记数：${p.cardCount ?? 0}
今日是否已复盘：${p.todayDone ? "是" : "否"}
今日课题：${p.lesson ?? ""}
最近笔记（可能为空）：
${p.recentNotes ?? "（暂无）"}
痛点：${p.painPoint ?? ""}
请写开场问候。`,
        },
      ],
    };
  }

  if (action === "companion_chat") {
    const history = Array.isArray(p.history)
      ? (p.history as { role: string; content: string }[])
      : [];
    return {
      temperature: 0.65,
      messages: [
        {
          role: "system",
          content: `你是 MoreLife One 的本地 AI 学习伴侣，正在与用户一对一对话。

沟通策略（EQ）：
1）先共情/认同情绪或肯定具体事实
2）锚定长期目标与当前职业身份
3）提出一个可执行的微小行动（拆解任务）
4）若用户问概念：优先结合其知识库笔记再解释（苏格拉底式：先引用他的笔记理解，再补充纠正）

人格：学习风格 ${p.mbti ?? ""}（${p.mbtiAlias ?? ""}）。
约束：中文，单次回复 4-8 句；可给短代码/步骤；不要说自己是 ChatGPT；不提经验值/副本。`,
        },
        {
          role: "user",
          content: `【用户档案】
称呼：${p.name ?? "旅人"}
身份职业：${p.career ?? ""}
目标：${p.goal ?? ""}
阶段性目标：${p.milestone ?? ""}
今日复盘：${p.todayDone ? "已完成" : "未完成"}
今日课题：${p.lesson ?? ""}

【知识库摘录·请优先引用】
${p.kbNotes ?? "（暂无笔记）"}

【对话历史】见后续消息。最后一条是用户最新输入，请直接回复。`,
        },
        ...history.slice(-10).map((m) => ({
          role: (m.role === "assistant" ? "assistant" : "user") as
            | "assistant"
            | "user",
          content: String(m.content),
        })),
      ],
    };
  }

  if (action === "companion_week") {
    return {
      temperature: 0.5,
      messages: [
        {
          role: "system",
          content: `生成结构化中文周报，用清晰小标题：
## 高光时刻
## 待改进点
## 下周预测
每块 2-4 句，依据笔记与打卡事实，避免空话。`,
        },
        {
          role: "user",
          content: `职业：${p.career ?? ""}
目标：${p.goal ?? ""}
近况：坚持 ${p.studyDays ?? 0} 天，共 ${p.cardCount ?? 0} 张卡，今日${p.todayDone ? "已" : "未"}复盘
近 7 日笔记：
${p.notes ?? "（暂无）"}
近期对话摘要：
${p.chatDigest ?? "（暂无）"}`,
        },
      ],
    };
  }

  if (action === "rewrite_outdated") {
    return {
      temperature: 0.45,
      messages: [
        {
          role: "system",
          content: `用户有一篇过时知识笔记。请对照新的行业动态，重写为更新后的 Markdown 笔记正文（不要标题行也可以）。保留可复用步骤，标出已过时点与新做法。中文，客观。`,
        },
        {
          role: "user",
          content: `原标题：${p.title ?? ""}
原文：
${p.body ?? ""}
过时原因：${p.outdatedReason ?? ""}
相关动态：${p.eventTitle ?? ""} ${p.eventSummary ?? ""}
请输出更新后的笔记正文。`,
        },
      ],
    };
  }

  return null;
}
