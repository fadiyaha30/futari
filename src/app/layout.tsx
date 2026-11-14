import type { Metadata } from "next";
import localFont from "next/font/local";
import { AnonymousSession } from "@/components/anonymous-session";
import { ja } from "@/lib/copy/ja";
import "./globals.css";

const inter = localFont({ src: "./fonts/Inter.ttf", weight: "100 900", variable: "--font-inter", display: "swap" });
const japanese = localFont({
  src: [
    { path: "./fonts/ZenMaruGothic-Medium.ttf", weight: "500" },
    { path: "./fonts/ZenMaruGothic-Bold.ttf", weight: "700" },
    { path: "./fonts/ZenMaruGothic-Black.ttf", weight: "900" },
  ],
  preload: false,
  variable: "--font-japanese",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Futari · ふたり",
  description: ja.home.tagline,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ja">
      <body className={`${inter.variable} ${japanese.variable}`}>
        <AnonymousSession />
        {children}
      </body>
    </html>
  );
}
