#!/usr/bin/env node
// Records real Sleeper API responses as test fixtures, scrubbed for a public repo.
// Usage: node scripts/record-sleeper-fixtures.mjs <username> <week>
// Scrubs: user ids, display/team names, avatars, league chat, league metadata.
import { mkdirSync, writeFileSync } from "node:fs";

const [username, weekArg] = process.argv.slice(2);
if (!username || !weekArg) throw new Error("Usage: record-sleeper-fixtures.mjs <username> <week>");
const BASE = "https://api.sleeper.app/v1";
const OUT = new URL("../apps/api/src/providers/sleeper/fixtures/", import.meta.url);
const get = async (path) => {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
};

const user = await get(`/user/${username}`);
const state = await get(`/state/nfl`);
const leagues = await get(`/user/${user.user_id}/leagues/nfl/${state.league_season}`);

// Consistent fake ids: the owner becomes "100", everyone else 101, 102...
const idMap = new Map([[user.user_id, "100"]]);
const fakeId = (id) => {
  if (id == null) return id;
  if (!idMap.has(id)) idMap.set(id, String(100 + idMap.size));
  return idMap.get(id);
};

// League ids are scrubbed too: a real id lets anyone look the league + members up on Sleeper.
const leagueIdMap = new Map(leagues.map((l, i) => [l.league_id, `90000000000000000${i + 1}`]));
const fakeLeague = (id) => leagueIdMap.get(id) ?? id;

const files = {
  "user.json": { username: "test_user", user_id: "100", display_name: "test_user" },
  "state.json": state,
  "leagues.json": leagues.map((l, i) => ({
    league_id: fakeLeague(l.league_id),
    name: `Test League ${i + 1}`,
    season: l.season,
    sport: l.sport,
    status: l.status,
    total_rosters: l.total_rosters,
    roster_positions: l.roster_positions,
    settings: l.settings,
    scoring_settings: l.scoring_settings,
  })),
};

for (const l of leagues) {
  const [rosters, users, matchups] = await Promise.all([
    get(`/league/${l.league_id}/rosters`),
    get(`/league/${l.league_id}/users`),
    get(`/league/${l.league_id}/matchups/${weekArg}`),
  ]);
  const fl = fakeLeague(l.league_id);
  files[`rosters-${fl}.json`] = rosters.map((r) => ({
    roster_id: r.roster_id,
    owner_id: fakeId(r.owner_id),
    co_owners: r.co_owners ? r.co_owners.map(fakeId) : null,
    league_id: fakeLeague(r.league_id),
    players: r.players,
    starters: r.starters,
    reserve: r.reserve,
    taxi: r.taxi,
    settings: r.settings,
  }));
  files[`users-${fl}.json`] = users.map((u) => {
    const id = fakeId(u.user_id);
    return {
      user_id: id,
      display_name: `Manager ${id}`,
      is_owner: u.is_owner,
      // Keep team_name presence (code branches on it) but scrub the value.
      metadata: u.metadata?.team_name ? { team_name: `Team ${id}` } : {},
    };
  });
  files[`matchups-${fl}-w${weekArg}.json`] = matchups;
}

mkdirSync(OUT, { recursive: true });
for (const [name, data] of Object.entries(files)) {
  writeFileSync(new URL(name, OUT), JSON.stringify(data, null, 2) + "\n");
}
console.log("Wrote", Object.keys(files).join(", "));
