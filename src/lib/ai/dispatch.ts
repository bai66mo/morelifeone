import { ollamaChat, ollamaPing, OLLAMA_MODEL } from "@/lib/ollama";

import type { AiAction, AiPayload, AiResult } from "./types";
import { logAiTelemetry } from "./telemetry";

async function runAiActionImpl(
  action: AiAction,
  payload: AiPayload = {}
): Promise<AiResult & Record<string, unknown>> {
  try {
    const body = { action, payload };

    if (body.action === "ping") {
      const ping = await ollamaPing();
      return { ...ping, model: OLLAMA_MODEL };
    }

    if (body.action === "companion") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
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
        { temperature: 0.7 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "companion_chat") {
      const p = body.payload ?? {};
      const history = Array.isArray(p.history)
        ? (p.history as { role: string; content: string }[])
        : [];
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `你是 MoreLife One 的本地 AI 学习伴侣，正在与用户一对一对话。

沟通策略（EQ）：
1）先共情/认同情绪或肯定具体事实
2）锚定长期目标与当前职业身份
3）提出一个可执行的微小行动（拆解任务）
4）若用户问概念：优先结合其知识库笔记再解释（苏格拉底式：先引用他的笔记理解，再补充纠正）

人格：学习风格 ${p.mbti ?? ""}（${p.mbtiAlias ?? ""}）。
- ESTJ/ENTJ：干脆、目标锚定、给验收标准
- ENFP/INFP：温暖、给选择、防发散
- INTJ/INTP：模型清晰、少鸡汤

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

【今日自建库材料】
${p.vaultMaterial ?? "（无）"}

【跨会话记忆】
${p.companionMemory ?? "（无）"}

【对话历史】见后续消息。最后一条是用户最新输入，请直接回复。`,
          },
          ...history.slice(-10).map((m) => ({
            role: (m.role === "assistant" ? "assistant" : "user") as
              | "assistant"
              | "user",
            content: String(m.content),
          })),
        ],
        { temperature: 0.65 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "companion_insight") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `根据学习数据写两段极短中文（合计不超过 90 字）：
第1行：今日状态评语（含能量/专注感受，如「精力充沛」「略疲惫但可推进」）
第2行：一条建议（针对薄弱点）
不要标题、不要列表符号。`,
          },
          {
            role: "user",
            content: `职业：${p.career ?? ""}
目标：${p.goal ?? ""}
MBTI：${p.mbti ?? ""}
坚持：${p.studyDays ?? 0}天 · 笔记：${p.cardCount ?? 0}
今日复盘：${p.todayDone ? "是" : "否"}
理论/实操粗估：${p.userTheory ?? 0}/${p.userPractice ?? 0}
最近笔记主题：${p.recentTags ?? "无"}
今日材料：${String(p.vaultMaterial ?? "无").slice(0, 120)}
记忆：${String(p.companionMemory ?? "无").slice(0, 80)}`,
          },
        ],
        { temperature: 0.55 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "companion_week") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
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
今日自建库：
${p.vaultMaterial ?? "（无）"}
跨会话记忆：
${p.companionMemory ?? "（无）"}
近期对话摘要：
${p.chatDigest ?? "（暂无）"}`,
          },
        ],
        { temperature: 0.5 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "coach_note") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `你是学习笔记教练。用户会给你目标与笔记类型，请输出 JSON（不要 markdown 代码块）：
{"title":"一句话标题","body":"笔记正文，分点写，80-180字","tags":["标签1","标签2"]}`,
          },
          {
            role: "user",
            content: `目标：${p.goal}
笔记类型：${p.kind}（concept=概念, practice=做法, pitfall=踩坑）
职业：${p.career ?? ""}
今日任务：${p.lesson ?? ""}
用户草稿：${p.draft ?? "（无，请直接生成示例笔记）"}
学习风格：${p.mbti ?? ""}`,
          },
        ],
        { temperature: 0.5 }
      );

      let parsed: { title?: string; body?: string; tags?: string[] } | null = null;
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) parsed = JSON.parse(jsonMatch[0]);
      } catch {
        parsed = null;
      }

      return {
        ok: true,
        text: content,
        note: parsed,
        model: OLLAMA_MODEL,
      };
    }

    if (body.action === "trend") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content:
              "你是个人发展趋势顾问。先用一句话提炼核心影响（20字内），再写 3-4 句通俗解读与一个可执行行动。不要黑话。",
          },
          {
            role: "user",
            content: `事件：${p.title}
摘要：${p.summary}
用户目标：${p.goal}
职业：${p.career}
请输出：
一句话总结：…
解读：…
行动建议：…`,
          },
        ],
        { temperature: 0.5 }
      );
      const oneLiner =
        content.match(/一句话总结[：:]\s*(.+)/)?.[1]?.trim() ||
        content.split("\n").find((l) => l.trim())?.trim() ||
        "";
      return {
        ok: true,
        text: content,
        summary: oneLiner.slice(0, 48),
        model: OLLAMA_MODEL,
      };
    }

    if (body.action === "trend_chat") {
      const p = body.payload ?? {};
      const history = Array.isArray(p.history) ? (p.history as { role: string; content: string }[]) : [];
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `你是 MoreLife One 的私人情报顾问，基于一条行业动态回答用户。结合用户职业与当前学习目标给具体建议。语气根据学习风格调整：
MBTI=${p.mbti ?? ""}。回答控制在 4-7 句中文，可给数字估算但要标明是推算。`,
          },
          ...history.slice(-6).map((m) => ({
            role: (m.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
            content: String(m.content),
          })),
          {
            role: "user",
            content: `动态标题：${p.title}
动态摘要：${p.summary}
用户职业：${p.career ?? ""}
用户目标：${p.goal ?? ""}
阶段性目标：${p.milestone ?? ""}
用户问题：${p.question ?? "这条动态对我有什么具体影响？"}`,
          },
        ],
        { temperature: 0.55 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "trend_action") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `把行业动态转化为一条可执行学习任务。只输出 JSON（不要 markdown）：
{"title":"【类型】任务名","body":"具体怎么做，80-150字","kind":"practice|concept|pitfall","tags":["标签"]}`,
          },
          {
            role: "user",
            content: `动态：${p.title}
摘要：${p.summary}
用户目标：${p.goal}
职业：${p.career}`,
          },
        ],
        { temperature: 0.4 }
      );
      let task: {
        title?: string;
        body?: string;
        kind?: string;
        tags?: string[];
      } | null = null;
      try {
        const m = content.match(/\{[\s\S]*\}/);
        if (m) task = JSON.parse(m[0]);
      } catch {
        task = null;
      }
      return { ok: true, text: content, task, model: OLLAMA_MODEL };
    }

    if (body.action === "trend_whatif") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `用户问「如果我不处理这条动态会怎样」。请给出简洁的 What-if 推演：
1）可能的坏结局（具体、可信）2）多久可能显现 3）最小补救动作。
语气严肃但不恐吓，3-6 句中文。`,
          },
          {
            role: "user",
            content: `动态：${p.title}
摘要：${p.summary}
用户目标：${p.goal}
职业：${p.career}`,
          },
        ],
        { temperature: 0.55 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "daily_brief") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `你是早报主播。根据用户 MBTI 调整语气：
ISTJ/ESTJ/ENTJ：严谨、优先风险与清单。
ENFP/ESFP/ENTP：热情、机会导向、鼓励探索。
其他：清晰、温和、具体。
用 80-140 字中文早报，覆盖：今日几条动态、最该先看哪条、一句行动。`,
          },
          {
            role: "user",
            content: `称呼：${p.name ?? "旅人"}
MBTI：${p.mbti ?? ""}
职业：${p.career ?? ""}
目标：${p.goal ?? ""}
待处理动态：
${p.items ?? "（无）"}`,
          },
        ],
        { temperature: 0.6 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "week_summary") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `你是学习复盘助手。根据用户本周笔记，用通俗中文写一段 120-200 字的周总结：
1）本周主要学会了什么 2）最值得记住的 2-3 个点 3）下周可继续推进的一小步。
不要黑话、不要列表过长，像朋友复盘一样说清楚。`,
          },
          {
            role: "user",
            content: `目标：${p.goal ?? ""}
本周笔记（标题与摘要）：
${p.notes ?? "（暂无）"}`,
          },
        ],
        { temperature: 0.55 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "daily_review") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `你是 MoreLife One 的 AI 学习助教。根据用户今日复盘，用 3-5 句中文给出点评：
肯定具体收获、点出可能薄弱点、给一个明天最小行动建议。语气像靠谱学长，不要空话。`,
          },
          {
            role: "user",
            content: `目标/身份：${p.goal ?? ""}
职业方向：${p.career ?? ""}
今日聚焦：${p.focus ?? ""}
核心收获：${p.insight ?? ""}
标签：${p.tags ?? ""}
代码/实操：${p.code ?? "（无）"}
遇到的坑：${p.problem ?? "（无）"}
如何解决：${p.solution ?? "（无）"}
掌握程度：${p.mastery ?? ""}/5
专注度：${p.focusScore ?? ""}/5`,
          },
        ],
        { temperature: 0.6 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "rewrite_outdated") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `用户有一篇过时知识笔记。请对照新的行业动态，重写为更新后的 Markdown 笔记正文。保留可复用步骤，标出已过时点与新做法。中文，客观，不要一级标题。`,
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
        { temperature: 0.45 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    if (body.action === "organize_paste") {
      const p = body.payload ?? {};
      const content = await ollamaChat(
        [
          {
            role: "system",
            content: `将用户粘贴的正文整理为 Markdown 笔记。
要求：一级标题；核心摘要；3 个结论；关键概念可展开；保留代码块；客观干货。`,
          },
          {
            role: "user",
            content: `建议标题：${p.title ?? "笔记"}
正文：
${p.text ?? ""}`,
          },
        ],
        { temperature: 0.35 }
      );
      return { ok: true, text: content, model: OLLAMA_MODEL };
    }

    return { ok: false, error: "未知 action" };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "AI 调用失败",
      model: OLLAMA_MODEL,
    };
  }
}

export async function runAiAction(
  action: AiAction,
  payload: AiPayload = {}
): Promise<AiResult & Record<string, unknown>> {
  const t0 = Date.now();
  try {
    const result = await runAiActionImpl(action, payload);
    logAiTelemetry({
      action,
      ok: result.ok !== false,
      ms: Date.now() - t0,
      chars: typeof result.text === "string" ? result.text.length : 0,
      model: typeof result.model === "string" ? result.model : OLLAMA_MODEL,
      error: result.error,
      stage: result.ok === false ? "error" : "done",
    });
    return result;
  } catch (e) {
    const error = e instanceof Error ? e.message : "AI 调用失败";
    logAiTelemetry({
      action,
      ok: false,
      ms: Date.now() - t0,
      error,
      stage: "exception",
      model: OLLAMA_MODEL,
    });
    return { ok: false, error, model: OLLAMA_MODEL };
  }
}
