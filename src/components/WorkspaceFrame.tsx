"use client";

import type { CSSProperties, ReactNode } from "react";

/** 视口内工作区：顶栏固定，内容区只在内部滚动 */
export function WorkspaceFrame({
  title,
  subtitle,
  actions,
  tabs,
  activeTab,
  onTabChange,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  tabs?: { id: string; label: string }[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-[var(--line)] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="display text-[1.75rem] leading-tight md:text-[2rem]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-[var(--ink-soft)]">
                {subtitle}
              </p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          ) : null}
        </div>
        {tabs && tabs.length > 0 && onTabChange && activeTab != null ? (
          <div className="mt-5 flex flex-wrap gap-6">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange(t.id)}
                className={`border-b-2 pb-2 text-[13px] transition-colors ${
                  activeTab === t.id
                    ? "border-[var(--ink)] font-medium text-[var(--ink)]"
                    : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : null}
      </header>
      <div className="mt-6 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
        {children}
      </div>
    </div>
  );
}

/** 双栏：左固定上下文，右为可滚动操作区（桌面）；小屏上下叠但各自有限高 */
export function SplitPanels({
  left,
  right,
  leftWidth = "280px",
}: {
  left: ReactNode;
  right: ReactNode;
  leftWidth?: string;
}) {
  return (
    <div
      className="grid h-full min-h-0 gap-4 lg:grid-cols-[var(--left)_minmax(0,1fr)]"
      style={{ ["--left" as string]: leftWidth } as CSSProperties}
    >
      <aside className="min-h-0 overflow-y-auto overscroll-contain border border-[var(--line)] bg-[var(--surface)] p-5 lg:max-h-full">
        {left}
      </aside>
      <section className="min-h-0 overflow-y-auto overscroll-contain border border-[var(--line)] bg-[var(--surface)] p-5">
        {right}
      </section>
    </div>
  );
}
