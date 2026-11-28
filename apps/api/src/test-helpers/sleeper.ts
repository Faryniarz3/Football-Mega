// Test-only: serves recorded Sleeper fixtures through a fake fetch.
import type { FetchLike } from "@fm/core";
import { readFileSync } from "node:fs";

const fx = (name: string) =>
  JSON.parse(
    readFileSync(new URL(`../providers/sleeper/fixtures/${name}`, import.meta.url), "utf8"),
  ) as unknown;

export const SLEEPER_LEAGUE = "900000000000000001";

export function sleeperFixtureFetch(): FetchLike {
  const routes: Record<string, unknown> = {
    "/user/test_user": fx("user.json"),
    "/user/nobody": null,
    "/state/nfl": fx("state.json"),
    "/user/100/leagues/nfl/2026": fx("leagues.json"),
    [`/league/${SLEEPER_LEAGUE}/rosters`]: fx(`rosters-${SLEEPER_LEAGUE}.json`),
    [`/league/${SLEEPER_LEAGUE}/users`]: fx(`users-${SLEEPER_LEAGUE}.json`),
    [`/league/${SLEEPER_LEAGUE}/matchups/12`]: fx(`matchups-${SLEEPER_LEAGUE}-w12.json`),
    [`/league/${SLEEPER_LEAGUE}/matchups/13`]: [],
  };
  return async (url) => {
    const path = url.replace("https://api.sleeper.app/v1", "");
    const known = path in routes;
    return {
      ok: known,
      status: known ? 200 : 404,
      headers: { get: () => null },
      json: async () => routes[path],
      text: async () => JSON.stringify(routes[path]),
    };
  };
}
