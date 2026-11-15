import { ja } from "@/lib/copy/ja";
import { HomeRoles } from "@/components/home-roles";

export default function Home() {
  return (
    <main className="home">
      <header className="home-heading">
        <div className="bubble-mark" aria-hidden="true">
          <span className="bubble sensei-bubble">{ja.role.sensei}</span>
          <span className="bubble seito-bubble">{ja.role.seito}</span>
        </div>
        <h1>{ja.home.title}</h1>
        <p>{ja.home.tagline}</p>
        <p>{ja.home.greeting}</p>
      </header>

      <section aria-labelledby="role-heading">
        <h2 id="role-heading">{ja.home.question}</h2>
        <HomeRoles />
      </section>

      <section className="games" aria-labelledby="games-heading">
        <h2 id="games-heading">{ja.home.canDo}</h2>
        <ol>
          {([1, 2, 3] as const).map((game) => (
            <li key={game}>
              <span className={`game-badge game-${game}`} aria-hidden="true">{`0${game}`}</span>
              <h3>{ja.games[game].name}</h3>
              <span className="skill-tag">{ja.home.gameSkills[game]}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="home-footer">
        <a href="/futari-user-guide.pdf" download="Futari-ユーザーガイド.pdf">
          {ja.home.downloadGuide}
        </a>
      </footer>
    </main>
  );
}
