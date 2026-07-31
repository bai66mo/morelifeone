import { describe, expect, it } from "vitest";
import {
  recomputeInstance,
  syncEventTasks,
  pendingPenalty,
} from "../instance";
import { applyOutdatedTags } from "../knowledge";
import { explainSocialValue } from "../social-value";
import { buildCompareVerdict } from "../compare";
import { nextStreak, todayKey, shiftDay } from "../../streak";
import type { EventTask, LifeInstance, SocialEvent } from "../../types";
import { initialCompanion } from "../../simulate";

function baseInst(over: Partial<LifeInstance> = {}): LifeInstance {
  return {
    id: "inst-a",
    slot: "A",
    name: "测试",
    goal: "学 LangChain",
    milestone: "30天",
    careerId: "ai-engineer",
    mbtiCode: "ESTJ",
    learningEfficiency: 1.1,
    focus: 1,
    dailyHours: 2,
    topicId: "t1",
    learnFromVaultId: null,
    createdAt: new Date().toISOString(),
    studyDays: 10,
    checkIns: 10,
    cardCount: 5,
    progress: 40,
    socialValue: 60,
    lastCheckIn: null,
    lastCardDate: null,
    streak: 3,
    todayDone: false,
    userTheory: 40,
    userPractice: 30,
    companion: initialCompanion("ESTJ"),
    frictionScore: 20,
    ...over,
  };
}

describe("domain/instance", () => {
  it("marks todayDone from lastCardDate", () => {
    const tasks: EventTask[] = [];
    const events: SocialEvent[] = [];
    const inst = recomputeInstance(
      baseInst({ lastCardDate: todayKey() }),
      tasks,
      events
    );
    expect(inst.todayDone).toBe(true);
  });

  it("syncEventTasks is idempotent", () => {
    const events: SocialEvent[] = [
      {
        id: "e1",
        title: "测试事件",
        summary: "s",
        body: "b",
        track: "ai",
        valueImpact: 1.1,
        type: "tech",
        date: "2026-01-01",
        sourceUrl: "https://example.com",
        sourceName: "t",
        action: "做一张卡",
      },
    ];
    const once = syncEventTasks([baseInst()], [], events);
    const twice = syncEventTasks([baseInst()], once, events);
    expect(twice.length).toBe(once.length);
  });

  it("pendingPenalty sums unresolved", () => {
    const tasks: EventTask[] = [
      {
        id: "1",
        eventId: "e",
        instanceId: "inst-a",
        title: "t",
        detail: "d",
        createdAt: "",
        resolved: false,
        penaltyPerDay: 4,
      },
      {
        id: "2",
        eventId: "e",
        instanceId: "inst-a",
        title: "t2",
        detail: "d",
        createdAt: "",
        resolved: true,
        penaltyPerDay: 4,
      },
    ];
    expect(pendingPenalty("inst-a", tasks)).toBe(4);
  });
});

describe("domain/knowledge", () => {
  it("marks outdated cards by tag overlap", () => {
    const events: SocialEvent[] = [
      {
        id: "ev",
        title: "新政策",
        summary: "s",
        body: "b",
        track: "ai",
        valueImpact: 1,
        type: "policy",
        date: "2026-01-01",
        sourceUrl: "https://example.com",
        sourceName: "g",
        action: "更新",
        outdatedTags: ["prompt"],
      },
    ];
    const topics = applyOutdatedTags(
      [
        {
          id: "t",
          title: "主题",
          description: "",
          cards: [
            {
              id: "c1",
              title: "旧提示词",
              body: "x",
              kind: "concept",
              tags: ["Prompt Engineering"],
              createdAt: new Date().toISOString(),
              outdated: false,
            },
          ],
          createdAt: new Date().toISOString(),
        },
      ],
      events
    );
    expect(topics[0].cards[0].outdated).toBe(true);
  });
});

describe("domain/compare + social", () => {
  it("picks higher-scoring identity to continue", () => {
    const a = baseInst({
      id: "a",
      studyDays: 30,
      cardCount: 40,
      socialValue: 80,
    });
    const b = baseInst({
      id: "b",
      studyDays: 3,
      cardCount: 2,
      socialValue: 40,
    });
    const v = buildCompareVerdict(a, b);
    expect(v.continueId).toBe("a");
    expect(v.pauseId).toBe("b");
  });

  it("explains pending event drag", () => {
    const inst = baseInst({ socialValue: 55 });
    const tasks: EventTask[] = [
      {
        id: "1",
        eventId: "e",
        instanceId: "inst-a",
        title: "很长的行业动态标题需要截断显示一下",
        detail: "d",
        createdAt: "",
        resolved: false,
        penaltyPerDay: 4,
      },
    ];
    const text = explainSocialValue(inst, tasks, []);
    expect(text).toContain("未处理");
    expect(text).toContain("-4");
  });
});

describe("streak", () => {
  it("continues streak on consecutive day", () => {
    const yesterday = shiftDay(todayKey(), -1);
    expect(nextStreak(yesterday, 2)).toBe(3);
  });
});
