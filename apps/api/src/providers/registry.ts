import type { FantasyProvider, ProviderId } from "@fm/core";
import { sleeperProvider } from "./sleeper/index.js";

/**
 * The single place platforms are plugged in.
 * Next: espn, yahoo. Kalshi (Phase 4) uses a different contract - positions, not matchups.
 */
const providers: Partial<Record<ProviderId, FantasyProvider<any, any>>> = {
  sleeper: sleeperProvider,
};

export function getProvider(id: string): FantasyProvider<any, any> | undefined {
  return Object.hasOwn(providers, id) ? providers[id as ProviderId] : undefined;
}

export function listProviders(): FantasyProvider<any, any>[] {
  return Object.values(providers);
}
