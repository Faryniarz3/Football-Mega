import type { FantasyLeague, FantasyMatchup, ProviderId } from "./models.js";

/**
 * Contract every fantasy platform adapter implements.
 * To add a platform (V2, V3...): implement this, register it in apps/api/src/providers/registry.ts.
 * Nothing else in the app should need to change.
 */
export interface FantasyProvider<TConfig = unknown, TCredentials = unknown> {
  id: ProviderId;
  displayName: string;
  /** Whether a connection needs stored secrets (cookies/tokens) or only public config. */
  requiresCredentials: boolean;
  /**
   * Validate user-supplied config when a connection is created, resolving anything
   * that needs a lookup (e.g. Sleeper username -> user id). Throws ProviderError("bad_config").
   */
  resolveConfig(input: unknown, fetch: FetchLike): Promise<TConfig>;
  listLeagues(ctx: ProviderContext<TConfig, TCredentials>): Promise<FantasyLeague[]>;
  /** Matchups for every league on this connection. `week` omitted = the platform's current week. */
  getMatchups(
    ctx: ProviderContext<TConfig, TCredentials>,
    week?: number,
  ): Promise<FantasyMatchup[]>;
}

export interface ProviderContext<TConfig, TCredentials> {
  config: TConfig;
  credentials: TCredentials | null;
  /** Injected so adapters are testable with recorded fixtures (no live network in tests). */
  fetch: FetchLike;
}

/** Minimal runtime-neutral fetch shape (Workers, browser and Node all satisfy it). */
export type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

export type ProviderErrorCode =
  | "bad_config"
  | "auth_expired" // e.g. ESPN cookies or Yahoo refresh token no longer valid
  | "not_found"
  | "rate_limited"
  | "upstream_changed" // response shape no longer matches what we expect
  | "upstream_error";

export class ProviderError extends Error {
  constructor(
    public readonly provider: ProviderId,
    public readonly code: ProviderErrorCode,
    message: string,
  ) {
    super(`[${provider}] ${code}: ${message}`);
    this.name = "ProviderError";
  }
}
