import type { Metadata } from "next";
import { Inter, Zen_Maru_Gothic } from "next/font/google";
import { AnonymousSession } from "@/components/anonymous-session";
import { ja } from "@/lib/copy/ja";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const japanese = Zen_Maru_Gothic({
  subsets: ["latin"],
  weight: ["500", "700", "900"],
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
