import { ja } from "@/lib/copy/ja";

export default function Home() {
  return (
    <main className="home">
      <header className="home-heading">
        <div className="bubble-mark" aria-hidden="true">
          <span className="bubble sensei-bubble">{ja.role.sensei}</span>
          <span className="bubble seito-bubble">{ja.role.seito}</span>
        </div>
        <h1>Futari</h1>
        <p>{ja.home.tagline}</p>
      </header>

      <section aria-labelledby="role-heading">
        <h2 id="role-heading">{ja.home.question}</h2>
        <div className="roles">
          <article className="role-card sensei-card">
            <span className="role-avatar" aria-hidden="true">{ja.role.sensei}</span>
            <h3>{ja.role.sensei}</h3>
            <p>{ja.home.senseiDescription}</p>
            <button type="button" disabled>{ja.home.createRoom}</button>
          </article>
          <article className="role-card seito-card">
            <span className="role-avatar" aria-hidden="true">{ja.role.seito}</span>
            <h3>{ja.role.seito}</h3>
            <p>{ja.home.seitoDescription}</p>
            <button type="button" disabled>{ja.home.joinRoom}</button>
          </article>
        </div>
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
    </main>
  );
}
