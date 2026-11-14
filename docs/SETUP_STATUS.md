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

## Finish Phase 1

1. Start the development server outside the execution sandbox with
   `nvm use && npm run dev -- --webpack`, then verify http://localhost:3000.
2. Confirm the bundled-font change passes standard GitHub CI and deployment.

Continue to Phase 2 only after these checks pass. The original downloaded PDFs and
ZIP are unchanged in Downloads; repository docs come from the ZIP's Markdown spec.
