# Foundation handoff

Prepared 14 November 2026. Phase 1 is complete. Phase 2 room transport is in progress.

## Included

- Next.js App Router scaffold with strict TypeScript, Tailwind, and Japanese fonts.
- Japanese home layout with create/join actions and the Phase 2 room screens.
- Supabase client helpers and anonymous session initialization/retry.
- Original spec, all 15 mockups, game engine/protocol/content schemas, and migration.
- Vitest tests for game privacy, grading, validation, action handling, and recap.
- GitHub Actions checks and a secret-free environment template.

## Validation performed

- Syntax transpilation: all 14 TypeScript source/config/test files passed.
- ESLint: passed using cached ESLint 9.39.5 and Next.js config 16.4.2.
- Strict type check: supplied game modules and Japanese copy passed using cached
  TypeScript 5.9.3 and Zod 4.6.7.
- Independent engine smoke checks passed with cached Zod: learner data projection,
  grading outcomes, stale/duplicate submissions, message validation, and recap.
- All original package files remain byte-for-byte intact except `ja.ts`, which was
  extended with Japanese connection-error/retry copy.

GitHub Actions run [43556110527](https://github.com/fadiyaha30/futari/actions/runs/43556110527)
completed successfully on Node 24.22.2: installation, lint, full TypeScript, all
14 Vitest tests, and the production build passed. The lint warning from the initial
PostCSS config has since been fixed.

The lockfile was recovered from GitHub's artifact and its SHA-256 verified.
Dependencies are pinned and CI uses `npm ci`. The subsequent run
[43560084827](https://github.com/fadiyaha30/futari/actions/runs/43560084827)
passed installation, lint, type checking, all 14 tests, and the production build.
PR #1 is merged. The offline dependency-cache workflow also passed in run
43560084858; its artifact was downloaded locally and its SHA-256 verified against GitHub
(`69a32ace2356ae3c9df925368130554d9a87aba2a5cd221cccdc9ece44b8997b`).

Node 24.22.2 is installed locally under nvm. Offline `npm ci` succeeded using
that verified cache. Local lint, full TypeScript and all 14 tests passed.
The initial build could not fetch Google Fonts. The same unmodified fonts and
OFL licenses are now bundled via `next/font/local`. A subsequent Webpack
production build passed (`npm run build -- --webpack`). Turbopack's internal
worker port and the development server's port are blocked by this execution
sandbox (`EPERM`); the owner must start the local server in Terminal so the
local browser check can finish. Standard CI continues to use Turbopack.

The Vercel foundation is deployed at https://futari-red-one.vercel.app.
Both public Supabase environment variables are saved in Vercel and in the ignored
local `.env.local`. Production deployment `0abc7d1` succeeded with those values. Deployed anonymous
sign-in was verified in Supabase: a new anonymous user appeared, and reloading
the app preserved the same user without creating another account.

Supabase Free project `futari` (`uaafzspxzuwpngdkxlsf`) exists in the Tokyo region.
Anonymous sign-ins are enabled. Migration `0001_init.sql` ran successfully on
14 November 2026. A query verified all six public application tables have RLS
on. Both room functions were verified as SECURITY DEFINER, executable by
`authenticated`, and not executable by `anon`. Both private Realtime membership policies were independently verified in the
dashboard (SELECT for receive, INSERT for send, authenticated including anonymous
sign-ins). Public Realtime access was disabled and the dashboard confirmed
“Successfully updated realtime settings.”

## Local acceptance and Phase 2

On 14 November the owner started the server in Terminal and Chrome successfully
rendered http://localhost:3000, completing Phase 1's local-running criterion.
The bundled-font change also deployed successfully on Vercel.

The Phase 2 implementation has passed local lint, strict TypeScript, all 19
Vitest tests, and a Webpack production build. Local browser checks verified:

- Teacher creates a room and sees a four-digit PIN.
- Invalid PIN shows the not-found message and preserves all four digits.
- An Incognito anonymous learner joins the teacher's room.
- Learner Presence reaches “Connected to Sensei.”
- Reopening the host URL restores the same PIN and shows the learner connected.
- Closing on Sensei shows the closed state on both screens; Seito remains closed
  after refresh.

GitHub Checks run 43583928832 passed the standard full check suite, and the Vercel
preview built successfully. A local Next.js hydration warning was inspected:
its diff shows browser-extension attributes (`bis_skin_checked`, `bis_register`,
and `__processed_*`) injected into Next.js metadata markup. No global hydration
suppression or extension setting was added.

Active learner reload and third-participant/own-room browser checks remain pending
at this checkpoint.
Two actual phones are still required before marking Phase 2 complete. See
`docs/ROOM_TESTING.md`. Game selection/start is not wired in this transport slice.
No new database schema or protocol event was introduced in Phase 2.

## Phase 3 work in progress

Game 1 screens, a committed-state host reducer, serialized guest submissions,
validated host restoration, approved round loading, and persist-before-broadcast
are implemented on the Game 1 branch. New migration 0002 makes snapshot, view,
sequence and per-round result writes atomic, with stale-host conflict rejection
and exact-retry handling. The original engine was extended; two bounds guards
were fixed so malformed answer indices are rejected without throwing.

Local lint, strict TypeScript, all 28 unit tests, and the Webpack production build
passed. The isolated PostgreSQL CI job exercises both migrations, snapshot/view
rollback, result deduplication, member restrictions and learner RLS. Its result,
live migration, sample seed, and browser/two-phone Game 1 checks are pending at
this checkpoint. Phase 3 is not marked complete.

Canonical production address: https://futari-benkyoukai-n3.vercel.app.

Game 1 browser verification (14 November): the live migration and approved sample
were applied successfully. A teacher and an Incognito learner completed the
wrong-answer path; reopening restored the choose/result screens and locked
submitted answers. The teacher reached no-more-rounds without repeating content,
then ended the session. A live read-only query confirmed status closed, seq 4,
both saved stages ended, and exactly one result row. A leading-zero PIN joined
successfully. Own-room and third-independent-profile rejection were verified.
The correct-answer UI was also verified in a fresh room: correct label, gloss,
highlighted text and locked result. Actual two-phone/wire-traffic acceptance
remains pending.

GitHub run 43605159172 passed both the standard app checks and isolated PostgreSQL
checks. Follow-up native-radio and malformed-view validation fixes require a
fresh CI run. No claim of real-device acceptance is made.
