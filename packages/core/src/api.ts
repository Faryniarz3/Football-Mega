/**
 * Request/response shapes shared by the API (apps/api) and the phone app (apps/web).
 * Changing a shape here type-checks both sides at once.
 */
import type { FantasyMatchup, ProviderId } from "./models.js";
import type { ProviderErrorCode } from "./providers.js";

export interface ConnectionView {
  id: string;
  provider: ProviderId;
  label: string;
  status: "active" | "auth_expired" | "disabled";
  lastError: string | null;
  createdAt: string;
}

export interface CreateConnectionRequest {
  provider: ProviderId;
  label?: string;
  /** Non-secret settings, provider-specific (e.g. { username } for Sleeper). */
  config: unknown;
  /** Secrets, provider-specific. Encrypted before storage; never returned by the API. */
  credentials?: unknown;
}

/** One entry per connection, so one platform failing never blanks the whole screen. */
export type ConnectionMatchups =
  | {
      connectionId: string;
      provider: ProviderId;
      label: string;
      ok: true;
      matchups: FantasyMatchup[];
    }
  | {
      connectionId: string;
      provider: ProviderId;
      label: string;
      ok: false;
      error: { code: ProviderErrorCode | "internal"; message: string };
    };

export interface MatchupsResponse {
  results: ConnectionMatchups[];
}
