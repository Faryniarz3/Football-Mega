/**
 * Platform-neutral data models. Every provider (ESPN, Sleeper, Yahoo, ...)
 * converts its own API shapes INTO these. The UI only ever sees these.
 *
 * Rule: add optional fields freely; renaming/removing a field is a breaking change.
 */

/** Every external platform the app can talk to. Add new ones here. */
export const PROVIDER_IDS = ["sleeper", "espn", "yahoo", "kalshi"] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

/** Sportsbooks we ingest bet slips from (via screenshot text, not an API). */
export const SPORTSBOOK_IDS = ["draftkings", "fanduel", "fanatics"] as const;
export type SportsbookId = (typeof SPORTSBOOK_IDS)[number];

/**
 * A player, carrying whichever platform IDs we know. Used to join data across platforms.
 * `name` is optional because some platforms (Sleeper) return only IDs in matchups;
 * the app fills names from the shared player table (see apps/web/src/lib/players.ts).
 */
export interface PlayerRef {
  name?: string;
  position?: string;
  nflTeam?: string;
  ids: Partial<Record<ProviderId, string>>;
}

export interface FantasyLeague {
  provider: ProviderId;
  leagueId: string;
  name: string;
  season: number;
}

export interface RosterSlot {
  /** null = empty starting slot (worth flagging to the user). */
  player: PlayerRef | null;
  /** Lineup slot label as the platform names it, e.g. "QB", "FLEX", "BN". */
  slot: string;
  isStarter: boolean;
  points: number;
  projectedPoints?: number;
}

export interface FantasyTeamScore {
  teamId: string;
  teamName: string;
  ownerName?: string;
  points: number;
  projectedPoints?: number;
  roster: RosterSlot[];
}

export interface FantasyMatchup {
  league: FantasyLeague;
  week: number;
  /** The user's own team. */
  me: FantasyTeamScore;
  /** Absent on bye weeks / median-only weeks. */
  opponent?: FantasyTeamScore;
}
