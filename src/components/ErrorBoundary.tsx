"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode; label?: string };
type State = { error: Error | null };

/** 关键工作区错误边界，避免整页白屏 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", this.props.label, error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-lg border border-[var(--danger)]/30 bg-[var(--surface)] p-6 text-sm">
          <p className="font-medium text-[var(--danger)]">
            {this.props.label ?? "这一块"}出了点问题
          </p>
          <p className="mt-2 text-[var(--ink-soft)]">
            {this.state.error.message || "未知错误"}
          </p>
          <button
            type="button"
            className="mt-4 text-[var(--accent-deep)] underline-offset-2 hover:underline"
            onClick={() => this.setState({ error: null })}
          >
            重试
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
