# Football Mega - working rules

- Package manager: **pnpm** (workspaces). Run `pnpm check` before every commit; it must pass.
- Read docs/ARCHITECTURE.md before structural changes; update docs/ROADMAP.md when a phase changes.
- Never write a platform adapter from memory: record a real response as a fixture first (docs/ADDING_A_PROVIDER.md).
- UI consumes only `@fm/core` models - never raw platform JSON.
- DB changes = new migration file; never edit an applied one.
- Secrets: never commit `.dev.vars`, tokens, cookies, or keys. Fixtures must be scrubbed of personal data.
- Pin dependency versions exactly. Bump `APP.version` + CHANGELOG.md per release.
- Ask the owner before anything involving sportsbook logins, scraping, or spending money.
