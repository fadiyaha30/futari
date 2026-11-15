import Link from "next/link";
import Image from "next/image";
import { ja } from "@/lib/copy/ja";

export default function Guide() {
  return (
    <main className="guide-page">
      <header className="guide-heading">
        <Link href="/">{ja.guide.backHome}</Link>
        <h1>{ja.guide.title}</h1>
      </header>
      <div className="guide-pages">
        {[1, 2, 3].map((page) => (
          <Image
            key={page}
            className="guide-page-image"
            src={`/guide/page-${page}.jpg`}
            alt={ja.guide.pageAlt(page)}
            width={1600}
            height={2263}
            sizes="(max-width: 1100px) calc(100vw - 32px), 1068px"
            priority={page === 1}
            unoptimized
          />
        ))}
      </div>
    </main>
  );
}
