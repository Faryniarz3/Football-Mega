import type { PlayerRef } from "@fm/core";

/** Compact entry from /data/players.json (built by scripts/build-players.mjs). */
interface Entry {
  n: string; // name
  p: string; // position
  t?: string; // NFL team
  e?: string; // ESPN id
  y?: string; // Yahoo id
}

export interface PlayerInfo {
  name: string;
  position?: string;
  nflTeam?: string;
}

let table: Promise<Record<string, Entry>> | null = null;
let byEspn: Map<string, Entry> | null = null;
let byYahoo: Map<string, Entry> | null = null;

/** Loads the player table once per app session. Missing table = names fall back to ids. */
export function loadPlayers(): Promise<Record<string, Entry>> {
  table ??= fetch("/data/players.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, Entry>>) : {}))
    .catch(() => ({}));
  return table;
}

function index(t: Record<string, Entry>) {
  if (byEspn && byYahoo) return;
  byEspn = new Map();
  byYahoo = new Map();
  for (const e of Object.values(t)) {
    if (e.e) byEspn.set(e.e, e);
    if (e.y) byYahoo.set(e.y, e);
  }
}

/** Best available display info: platform-provided name first, then the shared table. */
export function describePlayer(ref: PlayerRef, t: Record<string, Entry>): PlayerInfo {
  index(t);
  const hit =
    (ref.ids.sleeper ? t[ref.ids.sleeper] : undefined) ??
    (ref.ids.espn ? byEspn?.get(ref.ids.espn) : undefined) ??
    (ref.ids.yahoo ? byYahoo?.get(ref.ids.yahoo) : undefined);
  const info: PlayerInfo = {
    name: ref.name ?? hit?.n ?? `Player ${Object.values(ref.ids)[0] ?? "?"}`,
  };
  const position = ref.position ?? hit?.p;
  const nflTeam = ref.nflTeam ?? hit?.t;
  if (position) info.position = position;
  if (nflTeam) info.nflTeam = nflTeam;
  return info;
}
