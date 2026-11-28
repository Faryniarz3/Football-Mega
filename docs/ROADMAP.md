# Roadmap

| Phase | Scope                                                                                      | Status                  |
| ----- | ------------------------------------------------------------------------------------------ | ----------------------- |
| 0     | Foundation: monorepo, core models, leg logic, Worker + D1, PWA shell, auth, encryption, CI | Done                    |
| 1     | Fantasy: Sleeper -> ESPN (2 leagues) -> Yahoo; unified Matchups screen                     | Sleeper done; ESPN next |
| 2     | Live player stats (ESPN game data) + cross-platform player ID mapping                      |                         |
| 3     | Bet slips: iOS Shortcut -> text -> parser per sportsbook -> live leg tracking              | Needs sample slips      |
| 4     | Kalshi positions (official API)                                                            |                         |
| 5     | Friends: invite flow, per-user Shortcut                                                    |                         |
| Later | History/P&L, push alerts, Claude/MCP layer ("how's my Taylor leg?")                        |                         |

## Obstacle register

| Obstacle                                                          | Impact                                              | Strategy                                                                                                         |
| ----------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ESPN API is unofficial                                            | Can change without notice                           | Isolated adapter + fixture tests; `upstream_changed` error surfaces fast                                         |
| ESPN private leagues need `espn_s2` + `SWID` cookies; they expire | Matchups stop loading                               | Encrypted storage, `auth_expired` -> "reconnect ESPN" screen with paste steps                                    |
| Yahoo OAuth needs a registered app + HTTPS redirect               | One-time setup                                      | Worker URL is HTTPS; refresh tokens stored encrypted, auto-refresh                                               |
| No sportsbook APIs                                                | Can't auto-sync bets                                | Share-card -> iOS Shortcut (on-device text extraction) -> parser. No sportsbook logins stored, zero account risk |
| Sportsbooks redesign share cards                                  | Parser misreads                                     | Per-book parsers with fixture tests + confirm/edit screen before saving                                          |
| Sportsbook player names differ from ESPN's                        | Leg can't find its stat                             | DynastyProcess player-ID table + fuzzy match + manual pick fallback                                              |
| iOS web apps can't be share targets (WebKit bug 194593)           | No native "share to app"                            | iOS Shortcut in the share sheet (free). Native app later only if ever worth $99/yr                               |
| Workers free plan: 10 ms CPU/request                              | Heavy parsing could fail                            | Thin Worker; cache normalized data; Vercel fallback documented                                                   |
| Kalshi request signing on Workers                                 | Unverified                                          | Prove in Phase 4 spike before building UI                                                                        |
| Local Cloudflare runtime can't use the build sandbox's proxy      | `wrangler dev` can't reach platforms in the sandbox | `pnpm test:live` runs the same API in Node against real platforms                                                |
| Sleeper player DB is ~15 MB                                       | Too big for the Worker's CPU budget                 | Trimmed to ~70 KB gzipped at deploy time, served as a static file                                                |
