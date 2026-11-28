#!/usr/bin/env node
// Builds the cross-platform player table the phone app uses to show names.
// Source: Sleeper's player database (includes ESPN + Yahoo ids). Sleeper asks that this
// endpoint be called at most once a day - it runs only at build/deploy time.
// Output: apps/web/public/data/players.json  { [sleeperId]: { n, p, t?, e?, y? } }
import { mkdirSync, writeFileSync } from "node:fs";

const FANTASY_POSITIONS = new Set(["QB", "RB", "WR", "TE", "K", "DEF"]);
const res = await fetch("https://api.sleeper.app/v1/players/nfl");
if (!res.ok) throw new Error(`Sleeper players -> HTTP ${res.status}`);
const all = await res.json();

const out = {};
for (const [id, p] of Object.entries(all)) {
  if (!FANTASY_POSITIONS.has(p.position)) continue;
  const name = p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ");
  if (!name) continue;
  const e = { n: name, p: p.position };
  if (p.team) e.t = p.team;
  if (p.espn_id) e.e = String(p.espn_id);
  if (p.yahoo_id) e.y = String(p.yahoo_id);
  out[id] = e;
}
const count = Object.keys(out).length;
if (count < 1000)
  throw new Error(`Only ${count} players - Sleeper response looks wrong, refusing to write`);

const dir = new URL("../apps/web/public/data/", import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL("players.json", dir), JSON.stringify(out));
console.log(`players.json: ${count} players`);
