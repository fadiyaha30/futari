import Link from "next/link";
import { ja } from "@/lib/copy/ja";
import { HomeActionsProvider, HomeRoles, HomeRoomButton } from "@/components/home-roles";
import styles from "./home.module.css";

export default function Home() {
  return <HomeActionsProvider>
    <main className={styles.home}>
      <div className={styles.paper}>
        <header className={`${styles.header} mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-5 md:px-8 xl:px-10`}>
          <span className={styles.logo}><span className={styles.blobs} aria-hidden="true"><i /><i /></span>{ja.home.title}</span>
          <Link className={styles.guidePill} href="/guide"><span className="hidden sm:inline">{ja.guide.title}</span><span className="sm:hidden">{ja.home.guideShort}</span><span aria-hidden="true">↗</span></Link>
        </header>
        <section className={`${styles.hero} mx-auto max-w-[1280px] px-5 md:px-8 xl:px-10`} aria-labelledby="home-title">
          <h1 id="home-title"><span>{ja.home.headline.first}</span><span><em>{ja.home.headline.accent}</em><span className={styles.headlineRest}>{ja.home.headline.rest}</span></span></h1>
          <div className={styles.heroAside}>
            <p className={styles.tagline}>{ja.home.tagline.split("、").map((part, i, parts) => <span key={part}>{part}{i < parts.length - 1 ? "、" : ""}</span>)}<span className={styles.heroNote}>{ja.home.heroNote}</span></p>
            <div className={styles.stamp} aria-hidden="true"><div>{ja.home.stamp.map(text => <span key={text}>{text}</span>)}</div></div>
          </div>
        </section>
      </div>

      <HomeRoles />

      <section className={`${styles.paper} ${styles.modes}`} aria-labelledby="modes-title">
        <div className="mx-auto max-w-[1280px] px-5 md:px-8 xl:px-10">
          <div className={styles.sectionHeading}><h2 id="modes-title">{ja.home.canDo}</h2><p>{ja.home.gameIntro}</p></div>
          <ol className={styles.cards}>
            {([1, 2, 3] as const).map(game => <li key={game} className={styles.indexCard}>
              <span className={styles.tape} aria-hidden="true" />
              <div className={styles.cardIcon} aria-hidden="true">{ja.home.gameIcons[game]}</div>
              <span className={styles.cardNumber} aria-hidden="true">{`0${game}`}</span>
              <div className={styles.cardCopy}><p className={styles.category}><span className={styles.mobileNumber}>{`0${game}`} · </span>{ja.home.gameSkills[game]}</p><h3>{ja.games[game].name}</h3><p className={styles.cardDescription}>{ja.home.gameNotes[game]}</p></div>
            </li>)}
          </ol>
        </div>
      </section>

      <section className={`${styles.how} mx-auto max-w-[1280px] px-5 md:px-8 xl:px-10`} aria-labelledby="how-title">
        <h2 id="how-title">{ja.home.howTitle}</h2>
        <ol className={styles.steps}>{ja.home.steps.map((step, index) => <li key={step.title}><span className={styles.stepNumber} aria-hidden="true">{index + 1}</span><div><h3>{step.title}</h3><p>{step.body}</p></div></li>)}</ol>
      </section>

      <section className={`${styles.closing} mx-auto max-w-[1280px] px-5 md:px-8 xl:px-10`} aria-labelledby="closing-title">
        <p className={styles.greeting}>{ja.home.greeting}</p>
        <h2 id="closing-title">{ja.home.closingLines.map(line => <span key={line}>{line}</span>)}</h2>
        <div className={styles.closingActions}><HomeRoomButton role="sensei" className={styles.createButton} /><HomeRoomButton role="seito" className={styles.joinButton} /></div>
        <p className={styles.guideHint}>{ja.home.guideLead} <Link href="/guide">{ja.guide.title}</Link> {ja.home.guideTail}</p>
      </section>

      <footer className={styles.footer}><div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 md:px-8 xl:px-10"><span>{ja.home.title} — {ja.home.eyebrow}</span><Link href="/guide">{ja.guide.title}</Link></div></footer>
    </main>
  </HomeActionsProvider>;
}
