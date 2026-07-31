import type { Metadata } from "next";
import { Outfit, Noto_Sans_SC } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const noto = Noto_Sans_SC({
  variable: "--font-noto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "MoreLife One · 个人发展与趋势决策",
  description:
    "AI 路径推演、趋势感知、学习伴侣与个人知识库，帮你把发展目标变成可执行计划。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className={`${outfit.variable} ${noto.variable} h-full`}>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
