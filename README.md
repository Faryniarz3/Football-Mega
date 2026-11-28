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

## First deploy (one time)

```bash
npx wrangler login
npx wrangler d1 create football-mega      # copy the database_id into apps/api/wrangler.jsonc
pnpm --filter @fm/api db:migrate:remote
openssl rand -base64 32 | npx wrangler secret put CREDENTIALS_KEY --cwd apps/api
pnpm deploy
pnpm token:create owner iphone --remote
```

Open the `*.workers.dev` URL in Safari on iPhone -> Share -> **Add to Home Screen** -> Settings tab -> paste the token.

See [docs/ROADMAP.md](docs/ROADMAP.md) for phases and known obstacles.
