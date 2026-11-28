# Adding a platform

1. Add its id to `PROVIDER_IDS` in `packages/core/src/models.ts`.
2. Create `apps/api/src/providers/<id>/`:
   - `index.ts` - implements `FantasyProvider` (`resolveConfig`, `listLeagues`, `getMatchups`).
     Reference implementation: `apps/api/src/providers/sleeper/`.
   - `types.ts` - the platform's raw response shapes, only the fields we read.
   - `fixtures/` - real responses recorded by a script in `scripts/` (names, ids and league ids
     scrubbed - the repo is public). See `scripts/record-sleeper-fixtures.mjs`.
   - `index.test.ts` - feeds fixtures through a fake `fetch`, asserts normalized output.
3. Throw `ProviderError` with the right code:
   - `auth_expired` -> app prompts the user to reconnect (e.g. re-paste ESPN cookies)
   - `upstream_changed` -> response no longer matches expected shape (platform changed its API)
4. Register it in `apps/api/src/providers/registry.ts`.
5. Add a case to `apps/api/src/live.test.ts` (runs only with `pnpm test:live`).
6. `pnpm check` must pass.

**Never write an adapter from memory of an API.** Record a real response first, build against it.
