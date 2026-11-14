# Futari implementation status

Updated 15 November 2026. Production: https://futari-benkyoukai-n3.vercel.app.
The previous `futari-red-one.vercel.app` address redirects to it.

## Phases

Phase 1 setup is complete. Phase 2 room transport is merged and deployed.
Its actual two-phone acceptance remains pending. Phase 3 Game 1 is merged in
PR #3 and deployed. Phase 4 Games 2/3 and continuous play are implemented locally;
CI, migration, seeding, and browser verification are being completed. Content/admin
tools remain later work.

## Infrastructure

- Node 24.22.2 and locked dependencies installed locally. The offline npm cache
  artifact SHA-256 matched GitHub's digest before installation.
- Inter and Zen Maru Gothic are bundled with OFL licenses via `next/font/local`.
- Supabase project `uaafzspxzuwpngdkxlsf`, Tokyo region, anonymous sign-in enabled.
- Migrations 0001 and 0002 are applied; 0003 is pending verification and application. All six tables have RLS. Public Realtime access
  is off; receive/send membership policies were verified.
- Both public environment values are in ignored `.env.local` and Vercel.
  Deployed anonymous sign-in and persistence after reload were verified.
- Local server is started in the owner's Terminal. This execution sandbox
  cannot bind ports. Webpack local builds pass; standard CI uses Turbopack.

## Game 1 implementation

- Teacher picker, read-aloud screen, choose/result screens and header.
- React holds committed host state. Serialized transitions use existing game
  logic; all public views are produced by `toGuestView()`.
- Atomic snapshot/view/sequence/result saves, exact-retry deduplication and
  stale-host rejection. Required submission `viewSeq` rejects delayed actions
  across restarted round numbers.
- Only the teacher fetches approved round payloads; learner never reads host
  snapshots. One shuffled, approved spec sample is seeded idempotently.
- Learner selections lock on submission; the teacher advances. Phase 4 replaces exhaustion with complete cycles through each approved bank.
  Only an empty bank offers unavailable-content picker/end actions.

## Verified

Local lint, strict TypeScript, 28 unit tests and Webpack production build passed.
GitHub run [43607116486](https://github.com/fadiyaha30/futari/actions/runs/43607116486)
passed both app and isolated PostgreSQL jobs; the Vercel preview built successfully.
The database job verifies transaction rollback, idempotence, result uniqueness,
room membership, and learner/anonymous-role restrictions.

Browser checks with separate normal/Incognito identities verified:

- Create/join, wrong PIN with retained digits, leading-zero PIN.
- Own-room and third-independent-profile rejection.
- Both Game 1 grading outcomes, highlighted text, glosses and locked results.
- Reopening restores the saved choose/result screens; submitted answers stay locked.
- Teacher-only advancement, no-more-rounds without repeats, and session closing.
- A live read-only query confirmed the first Game 1 session had matching ended
  stages, sequence 4 and exactly one result row.

A development hydration warning was traced to extension-injected attributes in
Next.js metadata markup; no global suppression or extension-setting change was made.

## Remaining acceptance

Run `docs/ROOM_TESTING.md` and `docs/GAME1_TESTING.md` on actual phones, including
Wi-Fi interruptions and manual learner wire-traffic inspection. The payload
projection and database boundaries are covered by automated tests; manual wire
inspection has not been claimed. Full recap presentation is a later phase. Phase 4 checks are tracked in
`docs/PHASE4_TESTING.md`. See spec section 16 for unresolved content/disconnect decisions.
