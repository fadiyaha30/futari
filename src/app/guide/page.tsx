import Link from "next/link";
import { ja } from "@/lib/copy/ja";

export default function Guide() {
  return (
    <main className="guide-page">
      <header className="guide-heading">
        <Link href="/">{ja.guide.backHome}</Link>
        <h1>{ja.guide.title}</h1>
      </header>
      <iframe
        className="guide-viewer"
        src="/futari-user-guide.pdf"
        title={ja.guide.title}
      />
      <footer className="guide-footer">
        <p>{ja.guide.viewerHint}</p>
        <a href="/futari-user-guide.pdf">{ja.guide.openPdf}</a>
      </footer>
    </main>
  );
}
