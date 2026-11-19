# Futari implementation status

## Kana lookup correction (19 November 2026)

JMdict kana headwords are now indexed even when the same entry has kanji
spellings. Kanji-specific reading restrictions remain enforced. First-half
dictionary matches increased from 1,034 to 1,090 of 1,093 forms; only three
compound forms remain unmatched (listed in the private diagnostic report). Earlier counts below describe the prior
lookup and are superseded by this check. All 79 existing drafts revalidated;
none were approved or published. Lint, TypeScript, 75 tests and the Webpack
production build passed locally.

## Expanded first-half review batch (19 November 2026)

The requested scope is original vocabulary entries 1–1,080 (1,093 normalized
forms) and grammar points 1–55. Prepared 79 private drafts (40 Game 1, 19 Game 2,
20 Game 3), with 171 teacher examples. All 55 grammar points are offered;
110 vocabulary forms are targets/Game 2 candidates, 162 appear including
distractors. Complete vocabulary coverage is explicitly false: 983 target forms
remain missing. The subset has 1,034 dictionary-matched forms and 59 requiring
manual reading review. No content has been approved or published.

## Free authored pilot (19 November 2026)

The owner chose a free, one-month workflow instead of OpenAI API generation.
`content:drafts` validates authored JSON into a private local batch; local
`content:review -- --batch ...` needs no API or service-role key. Reviewed rows
can be exported as SQL with transactional source-ID/Game 2 key remapping.
Five rounds per game and all 45 Game 2 examples are prepared and structurally
validated under ignored `.local/questions/`. They are drafts, not native-speaker
approved. No new rows or approvals have been applied to production.
The OpenAI API workflow remains optional; no purchase or paid generation occurred.

## 19 November 2026: generation/review preparation

Local scripts now implement bounded offline generation with OpenAI structured
outputs and source-bound validation, JMdict reading checks, private recovery
files, and draft-only insertion. A separate loopback-only owner reviewer can
preview, edit, approve and reject drafts with revalidation and stale-write/CSRF
checks. No public admin route or database migration is introduced.

Verification: lint and strict TypeScript passed, 68 tests passed (including
bounded generation, rejected outputs, recovery ordering, reading restrictions,
source identity, CSRF/Host/Origin checks and stale reviews), and the Webpack
production build passed. The Game 2 review layout was inspected in Chrome with
synthetic data. Credentialed API/database execution and the live reviewer have
not yet been verified.

The local source/dictionary preflight found 2,194 source forms, 1,845 verified
readings, 1,144 initial Game 1 noun candidates and 110 grammar points against a
2024-10-07 JMdict snapshot. Unmatched forms are excluded, not declared incorrect.
API key, model and Supabase service-role configuration remain empty; no real
generation, draft insertion or approval has occurred. See
`docs/QUESTION_GENERATION.md` for setup and first-batch/review commands.

The historical entries below describe prior completed phases and their then-current status.

Updated 15 November 2026. Production: https://futari-benkyoukai-n3.vercel.app.
The previous `futari-red-one.vercel.app` address redirects to it.

## Phases

Phase 1 setup is complete. Phase 2 room transport is merged and deployed.
Its actual two-phone acceptance remains pending. Phase 3 Game 1 is merged in
PR #3 and deployed. Phase 4 Games 2/3 and continuous play are merged in
[PR #4](https://github.com/fadiyaha30/futari/pull/4) and deployed. Migration 0003 and the public Phase 4 sample seed are applied to production.
Both public Supabase variables now target Production and Preview. The preview
was redeployed after updating its settings. Desktop game checks passed; actual
two-phone acceptance and manual wire inspection remain pending. Phase 5 content cleanup and the offline importer are in progress; generation/admin remain later work.

## Infrastructure

- Node 24.22.2 and locked dependencies installed locally. The offline npm cache
  artifact SHA-256 matched GitHub's digest before installation.
- Inter and Zen Maru Gothic are bundled with OFL licenses via `next/font/local`.
- Supabase project `uaafzspxzuwpngdkxlsf`, Tokyo region, anonymous sign-in enabled.
- All three migrations are applied. Migration 0003 completed successfully and
  its new result sequence column was confirmed in the live database. All six tables have RLS. Public Realtime access is off; receive/send membership policies were verified.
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

Phase 4 local lint, strict TypeScript, 42 unit tests and Webpack production build
passed. The Vercel preview built successfully. Both CI jobs on commit c3437ea in run
[43649529052](https://github.com/fadiyaha30/futari/actions/runs/43649529052) passed
all migrations, seed ID reuse/idempotence, repeated-content results, transaction
rollback, retry deduplication and RLS checks. The app CI job also passed lint, types, all tests and the standard Turbopack build.

Live Supabase SQL editor reported success for migration 0003 and the Phase 4
sample seed. Preview room creation exposed missing Preview variable scope; both settings
were corrected and Preview deployment 6xJgmTGKV4xte74ydxygjLdJv9m6 reached Ready.

Phase 4 desktop checks used a teacher on the configured Vercel preview and an
independent learner identity on localhost, connected to the same Supabase room:

- All three picker options enabled; Game 2 selection toggle/send gates and reload
  persistence; learner waiting view hides candidates.
- Selected speaking pair, teacher-only example, attempt-2 retry cue, same pair
  restored after learner reload.
- Game 2 repeated the single saved sample through rounds 2 and 3, resetting picks.
- Game 3 empty-submit gate, multiple selections, all four outcome rows, prompt/
  English revealed after submit, locked result restored after reload.
- Repeated Game 3 sample produced all-correct feedback on both roles.
- Teacher ended the disposable room; learner showed the closed state.

A live read-only query for test room `f1ec4ea3-6000-4f84-8b0c-5e47bb846f84`
confirmed status closed, sequence 19, ended host/guest stages, two Game 2 results,
two Game 3 results, four distinct occurrence sequences and two content IDs.
Retries added no extra results; repeated content retained separate occurrences.
Browser screenshots are local QA artifacts under `/private/tmp/futari-phase4-*`.
No live speech quality, actual-phone layout, network interruption, or manual
wire inspection has been claimed.

Prior Phase 3 verification:
GitHub run [43607116486](https://github.com/fadiyaha30/futari/actions/runs/43607116486)
passed both app and isolated PostgreSQL jobs; the Vercel preview built successfully.
The database job verifies transaction rollback, idempotence, result uniqueness,
room membership, and learner/anonymous-role restrictions.

Phase 3 browser checks with separate normal/Incognito identities verified:

- Create/join, wrong PIN with retained digits, leading-zero PIN.
- Own-room and third-independent-profile rejection.
- Both Game 1 grading outcomes, highlighted text, glosses and locked results.
- Reopening restores the saved choose/result screens; submitted answers stay locked.
- Teacher-only advancement, the old Phase 3 exhaustion behavior, and session closing.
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

## Phase 5 import preparation

Owner PDFs were staged locally: 2,160 vocabulary entries and 110 grammar points.
Local cleanup split clear alternatives, normalized optional suru notation to base
forms and preserved all distinct duplicate glosses. Three ambiguous reading/gloss
variants are held locally. All 110 formation diagrams were inspected and transcribed;
330 Japanese/English example pairs were extracted separately as local reference
material. Editorial corrections and provenance are recorded in private reports.

The dry run validated 2,194 unique vocabulary keys and 110 grammar keys. The
importer is in draft PR #5. Local lint/types/build and 47 tests passed; both jobs
in GitHub run [43674675493](https://github.com/fadiyaha30/futari/actions/runs/43674675493)
passed, including generated-SQL rollback, literal safety and repeat-import checks.
The live import completed. An independent count/key-coverage query confirmed
2,197 vocab rows and 112 grammar rows (including existing samples), both complete
natural-key checksums matched, all six public tables retain RLS, and the approved
bank remains at three sample rounds. Baseline counts were 3 vocab, 3 grammar,
3 rounds. Existing source annotations/UUIDs are preserved by the tested upsert.
The PDFs, private JSON, example references and generated SQL are outside Git.
No OpenAI calls or question generation have occurred.
