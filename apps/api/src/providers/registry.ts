import type { FantasyProvider, ProviderId } from "@fm/core";

/**
 * The single place platforms are plugged in.
 * Phase 1 adds: sleeper, espn, yahoo. Phase 4 adds: kalshi (different contract - positions, not matchups).
 */
const providers: Partial<Record<ProviderId, FantasyProvider<any, any>>> = {};

export function getProvider(id: ProviderId): FantasyProvider<any, any> | undefined {
  return providers[id];
}

export function listProviders(): FantasyProvider<any, any>[] {
  return Object.values(providers);
}
