# Foundation handoff

Prepared 14 November 2026. Phase 1 is in progress; its external acceptance criteria
have not yet been met.

## Included

- Next.js App Router scaffold with strict TypeScript, Tailwind, and Japanese fonts.
- Japanese home layout; room controls disabled until Phase 2.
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

Recovered the generated lockfile from artifact 14097788370 and verified its ZIP
SHA-256 against GitHub's artifact digest. Direct dependencies are pinned to those
resolved versions, and CI now uses `npm ci`. A fresh CI run must validate this
reproducible-install change.

Node 24.22.2 is now installed locally under nvm and its version is verified.
Local `npm ci` remains blocked by DNS resolution to registry.npmjs.org.
The Vercel project `futari` has been created on the existing Hobby account;
deployment is paused at Vercel's email identity-verification step. Supabase is
waiting for account sign-in/connection. No database migration or live anonymous
sign-in verification has happened yet.

## Finish Phase 1

1. Run `nvm use` and `npm ci` locally when npm network access is restored.
2. Confirm the new lockfile-based CI run passes; run `npm run check` locally.
3. Create Supabase in Tokyo, enable anonymous sign-in, disable public Realtime
   channels, and apply `supabase/migrations/0001_init.sql`.
4. Add the public project URL/key to `.env.local` and verify a new anonymous user
   appears in Supabase and persists across reloads.
5. Import the repo into Vercel, set Node 24 and the public environment variables,
   and verify the deployed anonymous flow.

Continue to Phase 2 only after these checks pass. The original downloaded PDFs and
ZIP are unchanged in Downloads; repository docs come from the ZIP's Markdown spec.
