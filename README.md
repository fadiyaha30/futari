# Futari · ふたり

A two-person JLPT N3 study web app. A native speaker (先生 / Sensei) and learner
(生徒 / Seito) sit together with separate phones. The teacher reads aloud and
controls the session; the learner listens, selects answers, and speaks in person.

Foundation deployment: https://futari-benkyoukai-n3.vercel.app

## Current status

Phase 1 setup is complete: local rendering, Vercel deployment, anonymous sign-in,
the Supabase migration and private-only Realtime have been verified.

Phases 2 and 3 are merged and deployed: private rooms, persisted teacher state,
Game 1, and atomic session saves. Actual two-phone acceptance remains pending.

Phase 4 is merged and deployed: Games 2 and 3 and continuous saved-content play.
It adds migration `0003_continuous_play.sql` and sample content in
`supabase/seed_phase4.sql`. See `docs/PHASE4_TESTING.md` for checks and
`docs/SETUP_STATUS.md` for current verification. Phase 5 starts with the offline content importer; see `docs/CONTENT_IMPORT.md`.
Local question preparation and owner review tools are implemented; see
[`docs/QUESTION_GENERATION.md`](docs/QUESTION_GENERATION.md). The current free
workflow imports authored drafts and reviews local batches without API keys.
An expanded private 79-round first-half batch is ready for owner review;
approval/publication and complete vocabulary coverage are still pending.
Full session recap presentation remains later work.

## Local development

```sh
nvm install
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The home layout can render without Supabase settings.
After adding the public settings and restarting the server, the browser reuses an
existing session or creates an anonymous session on first visit. Reloading should
preserve the same user ID. Check Authentication → Users in Supabase to verify.

Node 24 is required by the current stable test tooling. Use `npm ci` to install
the versions in `package-lock.json`. Direct dependencies are pinned to the versions
verified by GitHub Actions.

## Supabase setup

1. Create a project in the Tokyo region.
2. Enable anonymous sign-ins under Authentication.
3. Disable public Realtime channel access.
4. Run all files in `supabase/migrations/` in filename order in the SQL editor, or link the project
   using the Supabase CLI and run `supabase db push`.
5. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
   A Supabase publishable key can be used in the second variable.

The service role and OpenAI key/model are used only by local content scripts.
The local reviewer needs no admin secret and has no production admin route.
These credentials are unnecessary for gameplay and anonymous sign-in.
Never prefix these secrets with `NEXT_PUBLIC_` or commit their values.

The server helper is intended for route handlers and server actions. Add Supabase's
session-refresh proxy before introducing authenticated server-rendered pages; do
not trust client-side `getSession()` as server authorization.

## Validation

```sh
npm run check
```

Runs ESLint, Next.js route-type generation and strict TypeScript, Vitest, and a
production build. Tests cover unrevealed learner views, grading, stale/duplicate
submissions, invalid message shapes, content validation, and review recap.
GitHub Actions runs the same checks on main and pull requests without secrets.
The same Google Fonts families are bundled with their OFL licenses and loaded
through `next/font/local`, so builds do not require access to Google Fonts.

## Deployment

Import this repository into Vercel using the Next.js preset, choose Node 24, and
set the two public Supabase variables before building. Add server-only variables
only when their features are implemented. Verify the deployed anonymous user flow
before marking Phase 1 complete. Test rooms on two actual phones during Phase 2.

## Source package and development order

- `docs/FUTARI_SPEC.md`: product behavior, security rules, phase acceptance criteria.
- `docs/mockups/`: 15 reference images for teacher and learner screens.
- `src/lib/game/`: original content schemas, protocol, projection, and grading logic.
- `src/lib/copy/ja.ts`: original Japanese interface copy, extended for auth errors.
- `supabase/migrations/0001_init.sql`: original schema, RLS, room RPCs, realtime policies.

Build in order: Setup → Rooms → Engine + Game 1 → Games 2 and 3 → Content → Resilience.
The teacher holds full state; `toGuestView()` is the only projection sent to the
learner. The learner must never query round payloads. Study sessions make no OpenAI
calls and have no timers, scores, recording, or automatic speech assessment.

Section 16 still tracks disconnect presentation; reading checks and the initial
local-only admin boundary were agreed with the owner on 19 November 2026.
Continuous selection is specified in section 7.4. The Phase 4 fixture supplies
UUIDs and all nine grammar/vocabulary example combinations.

## Offline dependency bootstrap

When this development machine cannot reach npm, run the **Prepare local
dependencies** workflow. It downloads exactly the lockfile's public packages for
macOS arm64, without running package scripts, and retains a content-addressed npm
cache for one day. Download the `futari-npm-cache` artifact, extract its archive
into a temporary cache directory, then install with Node 24:

```sh
npm ci --offline --cache /path/to/extracted-cache
```

The extracted directory should contain `_cacache`. npm checks package integrity
against `package-lock.json`. The artifact contains public registry packages and
no environment files or project secrets.
