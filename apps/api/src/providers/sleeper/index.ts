import {
  type FantasyLeague,
  type FantasyMatchup,
  type FantasyProvider,
  type FantasyTeamScore,
  type FetchLike,
  type RosterSlot,
  ProviderError,
} from "@fm/core";
import type {
  SleeperLeague,
  SleeperLeagueUser,
  SleeperMatchup,
  SleeperRoster,
  SleeperState,
  SleeperUser,
} from "./types.js";

const BASE = "https://api.sleeper.app/v1";

export interface SleeperConfig {
  username: string;
  userId: string;
}

async function getJson<T>(fetch: FetchLike, path: string): Promise<T> {
  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await fetch(BASE + path);
  } catch {
    throw new ProviderError("sleeper", "upstream_error", "Sleeper is unreachable right now");
  }
  if (res.status === 429) throw new ProviderError("sleeper", "rate_limited", path);
  if (!res.ok)
    throw new ProviderError("sleeper", "upstream_error", `${path} -> HTTP ${res.status}`);
  return (await res.json()) as T;
}

function expectArray<T>(value: unknown, what: string): T[] {
  if (!Array.isArray(value))
    throw new ProviderError("sleeper", "upstream_changed", `${what} is not a list`);
  return value as T[];
}

/** Sleeper uses "0" for an empty starting slot. (Not yet seen in recorded data; handled defensively.) */
const isEmptySlot = (id: string | undefined) => !id || id === "0";

function buildTeam(
  m: SleeperMatchup,
  roster: SleeperRoster | undefined,
  user: SleeperLeagueUser | undefined,
  starterSlots: string[],
): FantasyTeamScore {
  const starters = new Set(m.starters.filter((id) => !isEmptySlot(id)));
  const reserve = new Set(roster?.reserve ?? []);
  const taxi = new Set(roster?.taxi ?? []);

  const slots: RosterSlot[] = m.starters.map((id, i) => ({
    player: isEmptySlot(id) ? null : { ids: { sleeper: id } },
    slot: starterSlots[i] ?? "STARTER",
    isStarter: true,
    points: m.starters_points[i] ?? 0,
  }));
  for (const id of m.players) {
    if (starters.has(id)) continue;
    slots.push({
      player: { ids: { sleeper: id } },
      slot: reserve.has(id) ? "IR" : taxi.has(id) ? "TAXI" : "BN",
      isStarter: false,
      points: m.players_points[id] ?? 0,
    });
  }

  const team: FantasyTeamScore = {
    teamId: String(m.roster_id),
    teamName: user?.metadata?.team_name || user?.display_name || `Team ${m.roster_id}`,
    points: m.custom_points ?? m.points,
    roster: slots,
  };
  if (user?.display_name) team.ownerName = user.display_name;
  return team;
}

export const sleeperProvider: FantasyProvider<SleeperConfig, null> = {
  id: "sleeper",
  displayName: "Sleeper",
  requiresCredentials: false,

  async resolveConfig(input, fetch) {
    const username = (input as { username?: unknown } | null)?.username;
    if (typeof username !== "string" || !/^[A-Za-z0-9_]{1,40}$/.test(username.trim())) {
      throw new ProviderError("sleeper", "bad_config", "Enter a valid Sleeper username");
    }
    const user = await getJson<SleeperUser | null>(
      fetch,
      `/user/${encodeURIComponent(username.trim())}`,
    );
    if (!user?.user_id)
      throw new ProviderError("sleeper", "bad_config", `No Sleeper user "${username}"`);
    return { username: user.username, userId: user.user_id };
  },

  async listLeagues({ config, fetch }) {
    const state = await getJson<SleeperState>(fetch, "/state/nfl");
    const leagues = expectArray<SleeperLeague>(
      await getJson(fetch, `/user/${config.userId}/leagues/nfl/${state.league_season}`),
      "leagues",
    );
    return leagues.map((l): FantasyLeague => ({
      provider: "sleeper",
      leagueId: l.league_id,
      name: l.name,
      season: Number(l.season),
    }));
  },

  async getMatchups(ctx, week) {
    const { config, fetch } = ctx;
    const state = await getJson<SleeperState>(fetch, "/state/nfl");
    const wk = week ?? state.week;
    const leagues = expectArray<SleeperLeague>(
      await getJson(fetch, `/user/${config.userId}/leagues/nfl/${state.league_season}`),
      "leagues",
    );

    const perLeague = await Promise.all(
      leagues.map(async (league): Promise<FantasyMatchup | null> => {
        const [rosters, users, matchups] = await Promise.all([
          getJson<unknown>(fetch, `/league/${league.league_id}/rosters`).then((v) =>
            expectArray<SleeperRoster>(v, "rosters"),
          ),
          getJson<unknown>(fetch, `/league/${league.league_id}/users`).then((v) =>
            expectArray<SleeperLeagueUser>(v, "users"),
          ),
          getJson<unknown>(fetch, `/league/${league.league_id}/matchups/${wk}`).then((v) =>
            expectArray<SleeperMatchup>(v, "matchups"),
          ),
        ]);

        const myRoster = rosters.find(
          (r) => r.owner_id === config.userId || (r.co_owners ?? []).includes(config.userId),
        );
        const mine = myRoster && matchups.find((m) => m.roster_id === myRoster.roster_id);
        if (!myRoster || !mine) return null; // not on a roster, or no games scheduled that week

        const starterSlots = league.roster_positions.filter((p) => p !== "BN");
        const rosterById = new Map(rosters.map((r) => [r.roster_id, r]));
        const userById = new Map(users.map((u) => [u.user_id, u]));
        const team = (m: SleeperMatchup) => {
          const r = rosterById.get(m.roster_id);
          return buildTeam(m, r, r?.owner_id ? userById.get(r.owner_id) : undefined, starterSlots);
        };

        const opp =
          mine.matchup_id === null
            ? undefined
            : matchups.find(
                (m) => m.matchup_id === mine.matchup_id && m.roster_id !== mine.roster_id,
              );

        const result: FantasyMatchup = {
          league: {
            provider: "sleeper",
            leagueId: league.league_id,
            name: league.name,
            season: Number(league.season),
          },
          week: wk,
          me: team(mine),
        };
        if (opp) result.opponent = team(opp);
        return result;
      }),
    );
    return perLeague.filter((m): m is FantasyMatchup => m !== null);
  },
};
