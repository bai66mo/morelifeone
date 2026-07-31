"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** 每日作战已并入「平行的你」，保留旧入口做跳转 */
export default function WarRoomRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/workspace/lines");
  }, [router]);
  return <p className="text-[var(--ink-soft)]">前往平行的你 · 今日复盘…</p>;
}
