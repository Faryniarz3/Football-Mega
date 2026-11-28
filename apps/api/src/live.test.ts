/**
 * LIVE tests against real platforms. Skipped unless LIVE=1.
 * Use to check whether a platform changed its API:  pnpm test:live
 * Sleeper: set SLEEPER_USERNAME. Never asserts on personal data, only on shape.
 */
import type { MatchupsResponse } from "@fm/core";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { sha256Hex } from "./crypto.js";
import { memoryConnectionStore } from "./store.js";

const live = process.env.LIVE === "1";
const sleeperUser = process.env.SLEEPER_USERNAME;

describe.skipIf(!live || !sleeperUser)("live: sleeper", () => {
  it("connects and loads current-week matchups through the API", async () => {
    const hash = await sha256Hex("live");
    const store = memoryConnectionStore();
    const app = createApp({
      tokenStore: () => ({
        findUserIdByTokenHash: async (h) => (h === hash ? "live-user" : null),
        createToken: async () => undefined,
      }),
      connections: () => store,
      fetch: (url, init) => fetch(url, init),
    });
    const headers = { Authorization: "Bearer live", "Content-Type": "application/json" };
    const created = await app.request(
      "/api/v1/connections",
      {
        method: "POST",
        headers,
        body: JSON.stringify({ provider: "sleeper", config: { username: sleeperUser } }),
      },
      {} as never,
    );
    expect(created.status).toBe(201);

    const res = await app.request("/api/v1/matchups", { headers }, {} as never);
    const body = (await res.json()) as MatchupsResponse;
    const r = body.results[0]!;
    expect(r.ok, JSON.stringify(r)).toBe(true);
    if (!r.ok) return;
    expect(r.matchups.length, "no matchups returned (off-season or bye?)").toBeGreaterThan(0);
    for (const m of r.matchups) {
      expect(typeof m.me.points).toBe("number");
      expect(m.me.roster.some((s) => s.isStarter)).toBe(true);
      process.stdout.write(
        `[live] ${m.league.name} wk${m.week}: ${m.me.points} vs ${m.opponent?.points ?? "-"}\n`,
      );
    }
  }, 30_000);
});
