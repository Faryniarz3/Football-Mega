/**
 * Raw Sleeper API shapes - ONLY the fields we read.
 * Verified against real responses recorded in ./fixtures (week 12, 2026).
 * Docs: https://docs.sleeper.com
 */

export interface SleeperUser {
  user_id: string;
  username: string;
  display_name: string;
}

export interface SleeperState {
  week: number;
  season: string;
  league_season: string;
  season_type: string;
}

export interface SleeperLeague {
  league_id: string;
  name: string;
  season: string;
  /** Lineup slots in order, e.g. ["QB","RB",...,"BN"]. Starters map to these by index. */
  roster_positions: string[];
}

export interface SleeperRoster {
  roster_id: number;
  owner_id: string | null;
  co_owners: string[] | null;
  players: string[] | null;
  starters: string[] | null;
  reserve: string[] | null;
  taxi: string[] | null;
}

export interface SleeperLeagueUser {
  user_id: string;
  display_name: string;
  metadata: { team_name?: string } | null;
}

export interface SleeperMatchup {
  roster_id: number;
  /** null when the team has no head-to-head opponent this week. */
  matchup_id: number | null;
  points: number;
  /** Commissioner override of `points`; null when not overridden. */
  custom_points: number | null;
  starters: string[];
  starters_points: number[];
  players: string[];
  players_points: Record<string, number>;
}
