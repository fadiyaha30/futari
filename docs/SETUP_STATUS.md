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
43560084858; its artifact has not yet been downloaded locally.

Node 24.22.2 is installed locally under nvm. Local dependency installation remains
blocked by DNS resolution to registry.npmjs.org; local full checks have not run.

The Vercel foundation is deployed at https://futari-red-one.vercel.app.
Both public Supabase environment variables are saved in Vercel and in the ignored
local `.env.local`. Redeployment with those values is pending Vercel's email
identity verification. Deployed anonymous sign-in has not yet been verified.

Supabase Free project `futari` (`uaafzspxzuwpngdkxlsf`) exists in the Tokyo region.
Anonymous sign-ins are enabled. Migration `0001_init.sql` ran successfully on
14 November 2026. A query verified all six public application tables have RLS
on. Both room functions were verified as SECURITY DEFINER, executable by
`authenticated`, and not executable by `anon`. The private Realtime policies
were included in the successful migration; independent policy verification and
saving the private-only Realtime setting remain pending.

## Finish Phase 1

1. Complete Vercel email identity verification and redeploy the saved environment.
2. Verify a new anonymous user appears in Supabase and persists across reloads.
3. Disable public Realtime channels, save, and verify the setting persists.
4. Run the remaining Realtime policy query in `supabase/verify.sql`.
5. Download the prepared dependency-cache artifact or restore npm network access,
   install locally, and run `npm run check` and the local app.

Continue to Phase 2 only after these checks pass. The original downloaded PDFs and
ZIP are unchanged in Downloads; repository docs come from the ZIP's Markdown spec.
