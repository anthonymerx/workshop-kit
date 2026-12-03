# Contributing

The kit is vendored, not installed: workshops carry a copy in `src/kit/` written by
`.tools/kit_sync.py` at the shelf root. Change the kit here, never in a workshop's copy.

1. `npm ci`, then make the change with a test (`tests/` for logic, `scripts/browser-test.mjs` for behaviour in a page).
2. `npm run check` (lint, typecheck, unit tests, demo build, size budget) and `npm run test:browser`.
3. Commit, then re-sync each workshop that uses the kit: `python3 .tools/kit_sync.py --all` from the shelf root,
   and run each workshop's own checks before committing it.

Keep the kit free of any look of its own: structure, behaviour and accessible defaults only. Every colour,
face and ornament belongs to the workshop's tokens.
