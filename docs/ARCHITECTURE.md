# Architecture

## Principles

1. **Platform-neutral core.** Every platform's data is converted into `@fm/core` models. The UI never sees raw ESPN/Yahoo/Sleeper shapes, so a platform changing its API only touches one adapter.
2. **One plug-in point per platform.** Implement `FantasyProvider` (packages/core/src/providers.ts), register it in `apps/api/src/providers/registry.ts`. See [ADDING_A_PROVIDER.md](ADDING_A_PROVIDER.md).
3. **Pure logic is tested; I/O is injected.** Leg/parlay math lives in `core/legs.ts` with unit tests. Adapters receive `fetch` via context so they're tested against recorded fixtures, never live sites.
4. **Multi-user from day one.** Every row is scoped by `user_id`. Adding friends = creating users + tokens, no data migration.
5. **Secrets encrypted at rest.** Platform logins (ESPN cookies, Yahoo tokens, Kalshi key) are AES-256-GCM encrypted (`apps/api/src/crypto.ts`), bound to their row, versioned for key rotation. API tokens are stored only as SHA-256 hashes.
6. **Schema grows by migration only.** Never edit an applied migration; add `apps/api/migrations/000N_*.sql`.

## Request flow

```
iPhone (PWA)  --/api/v1/* + Bearer token-->  Worker (Hono)  --> D1 (users, tokens, connections)
     |                                           |
     +-- static app files (same Worker) ---------+--> ESPN / Sleeper / Yahoo / Kalshi
iOS Shortcut --POST bet-slip text (Phase 3)-->  Worker
```

Same origin for app + API: no CORS, one deploy.

## Cloudflare free-plan constraint

Workers free = **10 ms CPU per request** (waiting on network does NOT count). Keep the Worker thin: fetch, decrypt, normalize small payloads. If a provider's normalization exceeds this (watch for Error 1102), move combining work to the phone or cache normalized results in D1.

## Versioning

- API routes are under `/api/v1`. Breaking changes go to `/api/v2` while v1 keeps working.
- App version: `packages/core/src/app.ts` (`APP.version`). Changelog in `CHANGELOG.md`.
