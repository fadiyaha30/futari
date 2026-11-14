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

Full `npm run check` (including the Vitest suite and production build) has NOT
been verified. The terminal could not resolve registry.npmjs.org, so installing
the complete dependencies failed. Its installed Node 20 also needs upgrading to
the Node 24 selected in `.nvmrc`. Cached tools were used only for the checks above.
GitHub Actions results have not been confirmed. No lockfile has been generated;
commit the resolved `package-lock.json` once installation succeeds, then use
`npm ci` for reproducible installs.

## Finish Phase 1

1. Install Node 24 and run `npm install`; commit the generated lockfile.
2. Run `npm run check` and resolve any failures in the complete toolchain.
3. Create Supabase in Tokyo, enable anonymous sign-in, disable public Realtime
   channels, and apply `supabase/migrations/0001_init.sql`.
4. Add the public project URL/key to `.env.local` and verify a new anonymous user
   appears in Supabase and persists across reloads.
5. Import the repo into Vercel, set Node 24 and the public environment variables,
   and verify the deployed anonymous flow.

Continue to Phase 2 only after these checks pass. The original downloaded PDFs and
ZIP are unchanged in Downloads; repository docs come from the ZIP's Markdown spec.
