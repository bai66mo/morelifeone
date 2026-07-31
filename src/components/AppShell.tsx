"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp, getActive } from "@/lib/store";
import {
  usePendingEventCount,
  usePendingReviewCount,
  useProfile,
} from "@/lib/selectors";
import { FocusHomeStrip } from "@/components/FocusHomeStrip";
import { explainSocialValue } from "@/lib/domain";

type NavItem = { href: string; label: string; exact?: boolean };

const PRIMARY_NAV: NavItem[] = [
  { href: "/workspace/lines", label: "今日复盘", exact: true },
  { href: "/workspace/companion", label: "AI 伴侣" },
  { href: "/workspace/knowledge", label: "知识库" },
];

const MORE_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "分析决策",
    items: [
      { href: "/workspace/simulate", label: "路径推演" },
      { href: "/workspace/compare", label: "身份对比" },
      { href: "/workspace/radar", label: "趋势动态" },
    ],
  },
  {
    title: "个人设置",
    items: [
      { href: "/workspace/mbti", label: "学习风格" },
      { href: "/workspace/setup", label: "基础档案" },
    ],
  },
];

const FOCUS_KEY = "morelife-focus-mode";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const state = useApp();
  const instances = useApp((s) => s.instances);
  const resetAll = useApp((s) => s.resetAll);
  const mbtiResult = useApp((s) => s.mbtiResult);
  const profile = useProfile();
  const pending = usePendingEventCount();
  const pendingReview = usePendingReviewCount();
  const [focusMode, setFocusMode] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    try {
      const v = localStorage.getItem(FOCUS_KEY);
      if (v === "0") setFocusMode(false);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!profile.completed && pathname !== "/workspace/setup") {
      router.replace("/workspace/setup");
    }
  }, [profile.completed, pathname, router]);

  const active = getActive(state);
  const valueHint = active
    ? explainSocialValue(active, state.eventTasks, state.socialEvents)
    : "";

  const showFocusHome =
    focusMode &&
    (pathname === "/workspace/lines" || pathname === "/workspace");

  const badgeFor = (href: string) => {
    if (href === "/workspace/lines" && pendingReview > 0)
      return ` · ${pendingReview}`;
    if (href === "/workspace/radar" && pending > 0) return ` · ${pending}`;
    return "";
  };

  const navLink = (item: NavItem) => {
    const activeNav = item.exact
      ? pathname === item.href || pathname === "/workspace"
      : pathname.startsWith(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        className={`block border-l-2 px-3 py-2 text-[13px] transition-colors ${
          activeNav
            ? "border-[var(--ink)] font-medium text-[var(--ink)]"
            : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]"
        }`}
      >
        {item.label}
        {badgeFor(item.href)}
      </Link>
    );
  };

  const renderMoreGroups = () => (
    <div className="mt-4 flex flex-col gap-5">
      {MORE_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="eyebrow mb-2 px-3">{group.title}</p>
          <div className="flex flex-col">{group.items.map((item) => navLink(item))}</div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex h-dvh max-h-dvh overflow-hidden">
      <aside className="flex w-[196px] shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface)] px-2 py-6 md:w-[208px] md:px-3">
        <Link href="/workspace/lines" className="display px-3 text-[1.15rem] tracking-tight">
          MoreLife One
        </Link>
        <p className="mt-3 truncate px-3 text-[11px] text-[var(--ink-soft)]">
          {profile.completed ? profile.name : "未建档"}
          {mbtiResult ? ` · ${mbtiResult.code}` : ""}
          {instances.length ? ` · ${instances.length} 身份` : ""}
        </p>
        {valueHint ? (
          <p className="mt-2 line-clamp-2 px-3 text-[10px] leading-relaxed text-[var(--ink-soft)]">
            {valueHint}
          </p>
        ) : null}

        <nav className="mt-8 flex min-h-0 flex-1 flex-col overflow-y-auto">
          <p className="eyebrow mb-2 px-3">主路径</p>
          <div className="flex flex-col">{PRIMARY_NAV.map((item) => navLink(item))}</div>

          {focusMode ? (
            <div className="mt-6 border-t border-[var(--line)] pt-4">
              <button
                type="button"
                onClick={() => setMoreOpen((o) => !o)}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] text-[var(--ink-soft)] hover:text-[var(--ink)]"
              >
                <span>更多</span>
                <span className="text-[10px] tracking-wide">
                  {moreOpen ? "−" : "+"}
                </span>
              </button>
              {moreOpen ? renderMoreGroups() : null}
            </div>
          ) : (
            <div className="mt-6 border-t border-[var(--line)] pt-4">
              {renderMoreGroups()}
            </div>
          )}
        </nav>

        <div className="mt-3 space-y-1 border-t border-[var(--line)] pt-3">
          <button
            type="button"
            onClick={() => {
              const next = !focusMode;
              setFocusMode(next);
              if (next) setMoreOpen(false);
              try {
                localStorage.setItem(FOCUS_KEY, next ? "1" : "0");
              } catch {
                /* ignore */
              }
            }}
            className="w-full px-3 py-1.5 text-left text-[11px] text-[var(--ink-soft)] transition-colors hover:text-[var(--ink)]"
          >
            {focusMode ? "关闭专注模式" : "开启专注模式"}
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="w-full px-3 py-1.5 text-left text-[11px] text-[var(--ink-soft)] transition-colors hover:text-[var(--ink)]"
          >
            清空重来
          </button>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-transparent">
        <div className="mx-auto flex h-full w-full max-w-5xl min-h-0 flex-col px-5 py-4 md:px-8 md:py-5">
          <div className="fade-in flex min-h-0 flex-1 flex-col overflow-hidden">
            {showFocusHome ? <FocusHomeStrip /> : null}
            <div className="min-h-0 flex-1 overflow-hidden">
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
