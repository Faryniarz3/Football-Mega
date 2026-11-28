# Football Mega

One phone screen for every fantasy team (ESPN, Sleeper, Yahoo) and every bet (DraftKings, FanDuel, Fanatics, Kalshi), with live leg tracking - e.g. **"J. Taylor 67 / 100 rush yds, Q3"**.

- **Free to run**: Cloudflare Workers + D1 free tier.
- **Phone-first**: installs to the iPhone home screen (no App Store).
- **Bets in one tap**: share the bet-slip card to an iOS Shortcut (Phase 3).

## Repo layout

```
packages/core   Shared models, provider contract, leg/parlay logic (pure, tested)
apps/api        Cloudflare Worker: /api/* + serves the built web app. D1 migrations.
apps/web        React PWA (the phone app)
scripts/        One-off ops scripts (create access tokens)
docs/           Architecture, roadmap + obstacles, how to add a platform
```

## Local development

Requires Node 22+ and pnpm (`corepack enable pnpm`).

```bash
pnpm install
pnpm --filter @fm/api db:migrate:local
pnpm token:create owner laptop          # prints a token for the Settings screen
pnpm build && pnpm dev:api              # app + API at http://localhost:8787
```

`pnpm check` runs typecheck + tests + build (same as CI).
`pnpm players` builds the player-name table. `SLEEPER_USERNAME=you pnpm test:live` checks real Sleeper.

## Deploy (GitHub Actions)

Every push to `main` deploys automatically once one repo secret exists:

1. Cloudflare: create an API token from the **Edit Cloudflare Workers** template, plus **Account / D1 / Edit**.
2. GitHub: Settings -> Secrets and variables -> Actions -> `CLOUDFLARE_API_TOKEN`.
3. Push to `main` (or run the Deploy workflow manually). The first run creates the database,
   applies migrations and generates the encryption key inside Cloudflare.
4. GitHub secret `SETUP_CODE`: a passphrase of 16+ characters. Open the app on your phone ->
   Settings -> enter it once. The device gets its own access token. No command line needed.

The workflow also redeploys daily to refresh the player table.

Open the `*.workers.dev` URL in Safari on iPhone -> Share -> **Add to Home Screen** -> Settings tab -> paste the token.

See [docs/ROADMAP.md](docs/ROADMAP.md) for phases and known obstacles.
