# Futari

Read `docs/FUTARI_SPEC.md` before changes. It is the product source of truth.
Follow its phase order and acceptance criteria. Preserve and extend the supplied
game engine, protocol, schemas, migration, and Japanese copy instead of replacing them.

- Every learner payload must come from `toGuestView()`. Never send HostState,
  unrevealed answer keys, or round payloads to the learner.
- All interface strings come from `src/lib/copy/ja.ts`. Keep `lang="ja"`.
- No timers, scores, streaks, recording, or automatic speech grading.
- No OpenAI calls during sessions; secrets stay in server code or offline scripts.
- Validate incoming realtime messages with Zod; ignore invalid or stale actions.
- Only the teacher advances rounds or controls the session.
- Update the spec alongside schema, protocol, or hard-rule changes.
- Ask the owner about the unresolved decisions in section 16 before implementing them.

Use Node 24 (`nvm use`), `npm ci` once a lockfile is present, and `npm run check`.
Never commit `.env.local`, API keys, generated content containing private lists,
or local build artifacts. See README for phase status and external setup.
