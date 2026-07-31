"use client";

import Link from "next/link";
import { motion } from "framer-motion";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(165deg,#f7f8f6_0%,#eef1ee_48%,#e5ebe8_100%)]" />
        <div className="float-slow absolute -right-24 top-20 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(42,95,82,0.12),transparent_68%)]" />
        <div className="absolute bottom-0 left-0 h-px w-full bg-[var(--line)]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-8">
        <div className="display text-lg tracking-tight md:text-xl">
          MoreLife One
        </div>
        <Link
          href="/workspace/setup"
          className="text-[13px] text-[var(--ink-soft)] transition-colors hover:text-[var(--ink)]"
        >
          开始
        </Link>
      </header>

      <section className="relative z-10 mx-auto flex min-h-[calc(100vh-6rem)] w-full max-w-5xl flex-col justify-center px-6 pb-20">
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="eyebrow"
        >
          AI Personal Growth OS
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.05 }}
          className="display mt-6 max-w-3xl text-5xl leading-[1.05] tracking-tight md:text-6xl"
        >
          把发展目标
          <br />
          变成可执行计划
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
          className="mt-7 max-w-lg text-[15px] leading-relaxed text-[var(--ink-soft)] md:text-base"
        >
          路径推演、趋势感知、学习伴侣与知识沉淀——每天推进一小步，把选择变成资产。
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2 }}
          className="mt-10 flex flex-wrap items-center gap-5"
        >
          <Link href="/workspace/setup" className="btn-primary">
            建立基础档案
          </Link>
          <span className="text-[12px] text-[var(--ink-soft)]">本地优先 · 约一分钟开始</span>
        </motion.div>
      </section>
    </main>
  );
}
