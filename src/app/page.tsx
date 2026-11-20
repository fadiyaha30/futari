import { ja } from "@/lib/copy/ja";
import { HomeRoles } from "@/components/home-roles";
import Link from "next/link";

export default function Home() {
  return (
    <main className="home">
      <nav className="home-nav" aria-label={ja.home.title}>
        <span className="home-wordmark"><span className="brand-dots" aria-hidden="true"><i /><i /></span>{ja.home.title}</span>
        <Link href="/guide">{ja.home.viewGuide}<span aria-hidden="true">↗</span></Link>
      </nav>

      <header className="home-heading">
        <div className="home-intro">
          <p className="home-eyebrow">{ja.home.eyebrow}</p>
          <h1>{ja.home.welcome.map((line) => <span key={line}>{line}</span>)}</h1>
          <p className="home-tagline">{ja.home.tagline.split("、").map((part, index, parts) => <span key={part}>{part}{index < parts.length - 1 ? "、" : ""}</span>)}</p>
          <p className="home-greeting"><span aria-hidden="true">✳</span><span>{ja.home.greeting}</span></p>
        </div>
        <div className="study-desk" aria-hidden="true">
          <div className="desk-orbit" />
          <div className="desk-card desk-card-back" />
          <div className="desk-card desk-card-front">
            <span className="desk-card-label">{ja.home.eyebrow}</span>
            <span className="desk-reading">{ja.home.deskReading}</span>
            <span className="desk-word">{ja.home.deskWord}</span>
            <span className="desk-card-line" />
            <span className="desk-note">{ja.home.deskNote}</span>
          </div>
          <span className="desk-bubble desk-sensei">{ja.role.sensei}<span>!</span></span>
          <span className="desk-bubble desk-seito">{ja.role.seito}<span>♪</span></span>
          <span className="desk-spark">✳</span>
        </div>
      </header>

      <section className="home-start" aria-labelledby="role-heading">
        <div className="home-section-heading">
          <div><p className="home-eyebrow">{ja.home.startLabel}</p><h2 id="role-heading">{ja.home.question}</h2></div>
          <p className="home-section-hint">{ja.home.startHint}</p>
        </div>
        <HomeRoles />
      </section>

      <section className="games" aria-labelledby="games-heading">
        <div className="home-section-heading"><h2 id="games-heading">{ja.home.canDo}</h2><p className="home-section-hint">{ja.home.gameIntro}</p></div>
        <ol>
          {([1, 2, 3] as const).map((game) => (
            <li key={game}>
              <div className="game-card-heading"><span className={`game-badge game-${game}`} aria-hidden="true">{`0${game}`}</span><span className="skill-tag">{ja.home.gameSkills[game]}</span></div>
              <h3>{ja.games[game].name}</h3>
              <p>{ja.home.gameNotes[game]}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="home-footer">
        <p>{ja.home.footerNote}</p>
        <Link href="/guide"><span>{ja.home.guideHint}</span>{ja.home.viewGuide}<span aria-hidden="true">↗</span></Link>
      </footer>
    </main>
  );
}
