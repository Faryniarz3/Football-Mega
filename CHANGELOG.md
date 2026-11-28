# Changelog

## 0.2.0 - Sleeper + Matchups

- Sleeper connector (username only, no login) built against recorded, scrubbed fixtures.
- API: add/list/remove connections; `/api/v1/matchups` with per-platform error isolation.
- Matchups screen: live scores, starters, bench, empty-slot warning, auto-refresh every 60s.
- Cross-platform player table (Sleeper database incl. ESPN + Yahoo ids), rebuilt on each deploy.
- GitHub Actions auto-deploy to Cloudflare (inactive until the CLOUDFLARE_API_TOKEN secret exists).
- `pnpm test:live` checks real platforms for API changes.
- Device setup code: sign in a phone with a passphrase (GitHub secret `SETUP_CODE`), no laptop needed.

## 0.1.0 - Foundation

- Monorepo (pnpm): `@fm/core`, `@fm/api` (Cloudflare Worker), `@fm/web` (PWA).
- Platform-neutral models + `FantasyProvider` contract.
- Leg/parlay evaluation (over/under, alt lines, pushes) with tests.
- Bearer-token auth (hashed), AES-GCM credential encryption, D1 schema v1.
- iPhone-installable app shell; CI (typecheck, test, build).
