import { ProviderError } from "@fm/core";
import { describe, expect, it } from "vitest";
import { SLEEPER_LEAGUE, sleeperFixtureFetch } from "../../test-helpers/sleeper.js";
import { sleeperProvider } from "./index.js";

const LEAGUE = SLEEPER_LEAGUE;
const fakeFetch = sleeperFixtureFetch();

const ctx = {
  config: { username: "test_user", userId: "100" },
  credentials: null,
  fetch: fakeFetch,
};

describe("sleeper provider", () => {
  it("resolves a username to a user id", async () => {
    expect(await sleeperProvider.resolveConfig({ username: "test_user" }, fakeFetch)).toEqual({
      username: "test_user",
      userId: "100",
    });
  });

  it("rejects unknown and malformed usernames", async () => {
    await expect(sleeperProvider.resolveConfig({ username: "nobody" }, fakeFetch)).rejects.toThrow(
      ProviderError,
    );
    await expect(sleeperProvider.resolveConfig({ username: "../x" }, fakeFetch)).rejects.toThrow(
      /valid Sleeper username/,
    );
  });

  it("lists leagues for the current season", async () => {
    const leagues = await sleeperProvider.listLeagues(ctx);
    expect(leagues).toEqual([
      { provider: "sleeper", leagueId: LEAGUE, name: "Test League 1", season: 2026 },
    ]);
  });

  it("builds week 12 matchup from real data", async () => {
    const [m] = await sleeperProvider.getMatchups(ctx, 12);
    expect(m).toBeDefined();
    expect(m!.week).toBe(12);
    expect(m!.me.teamId).toBe("1");
    expect(m!.me.points).toBe(53.2);
    expect(m!.opponent?.teamId).toBe("6");
    expect(m!.opponent?.points).toBe(7.7);

    const starters = m!.me.roster.filter((s) => s.isStarter);
    expect(starters.map((s) => s.slot)).toEqual([
      "QB",
      "RB",
      "RB",
      "WR",
      "WR",
      "WR",
      "TE",
      "FLEX",
      "SUPER_FLEX",
      "DEF",
    ]);
    expect(starters[0]).toMatchObject({ points: 28.3, player: { ids: { sleeper: "11560" } } });
    expect(starters[9]?.player?.ids.sleeper).toBe("TB"); // team defense id

    const bench = m!.me.roster.filter((s) => !s.isStarter);
    expect(bench).toHaveLength(15);
    expect(bench.filter((s) => s.slot === "IR")).toHaveLength(2);
    expect(bench.filter((s) => s.slot === "TAXI")).toHaveLength(3);
  });

  it("uses scrubbed team names from league users", async () => {
    const [m] = await sleeperProvider.getMatchups(ctx, 12);
    expect(m!.me.teamName).toMatch(/^(Team|Manager) 100$/);
  });

  it("defaults to the current week from /state/nfl", async () => {
    const [m] = await sleeperProvider.getMatchups(ctx);
    expect(m!.week).toBe(12);
  });

  it("returns nothing for a week with no matchups", async () => {
    expect(await sleeperProvider.getMatchups(ctx, 13)).toEqual([]);
  });
});
