/**
 * Pure logic for "how is my bet leg doing right now?"
 * No I/O here: give it a stat value + game state, get a status back.
 * This is what powers "J. Taylor 67 / 100 rush yds".
 */

/**
 * How the line is compared. Sportsbooks phrase lines two ways:
 *  - "Over 99.5" / "Under 99.5"  -> gt / lt (strict)
 *  - "100+ Rushing Yards"        -> gte (at least)
 */
export type LineOp = "gt" | "gte" | "lt" | "lte";

export interface LineTarget {
  op: LineOp;
  value: number;
}

export type GamePhase = "pre" | "live" | "final";

export type LegStatus =
  | "pending" // game hasn't started
  | "live_hitting" // in progress, currently satisfied (NOT final: yards can go down)
  | "live_not_hitting" // in progress, not currently satisfied
  | "won"
  | "lost"
  | "push"
  | "unknown"; // no stat data available (yet)

export interface LegProgress {
  status: LegStatus;
  current: number | null;
  target: LineTarget;
  /** Amount still needed for an over-type leg; cushion left for an under-type leg. Null if unknown. */
  remaining: number | null;
}

export function satisfies(value: number, target: LineTarget): boolean {
  switch (target.op) {
    case "gt":
      return value > target.value;
    case "gte":
      return value >= target.value;
    case "lt":
      return value < target.value;
    case "lte":
      return value <= target.value;
  }
}

/**
 * Smallest amount of the stat that still has to happen (over) or can still happen (under).
 * Assumes integer-valued stats (yards, receptions, TDs) - true for all NFL box-score props.
 */
function remainingFor(value: number, target: LineTarget): number {
  switch (target.op) {
    case "gte":
      return Math.max(0, target.value - value);
    case "gt":
      return Math.max(0, Math.floor(target.value) + 1 - value);
    case "lte":
      return Math.max(0, target.value - value);
    case "lt":
      return Math.max(0, Math.ceil(target.value) - 1 - value);
  }
}

export function evaluateLeg(
  current: number | null,
  target: LineTarget,
  phase: GamePhase,
): LegProgress {
  if (phase === "pre") {
    return {
      status: "pending",
      current,
      target,
      remaining: current === null ? null : remainingFor(current, target),
    };
  }
  if (current === null) {
    return { status: "unknown", current, target, remaining: null };
  }
  const remaining = remainingFor(current, target);
  const hit = satisfies(current, target);

  if (phase === "live") {
    return { status: hit ? "live_hitting" : "live_not_hitting", current, target, remaining };
  }

  // Final: a strict line on a whole number that lands exactly on it is a push ("Over 100", got 100).
  const strict = target.op === "gt" || target.op === "lt";
  if (strict && Number.isInteger(target.value) && current === target.value) {
    return { status: "push", current, target, remaining };
  }
  return { status: hit ? "won" : "lost", current, target, remaining };
}

export type BetStatus = "pending" | "live" | "won" | "lost" | "push";

/**
 * Roll leg statuses up to a parlay/single status.
 * One lost leg loses the bet. Pushed legs drop out (the book re-prices the parlay).
 */
export function rollUpBet(legs: LegStatus[]): BetStatus {
  if (legs.length === 0) return "pending";
  if (legs.includes("lost")) return "lost";
  const final = legs.every((s) => s === "won" || s === "push");
  if (final) return legs.every((s) => s === "push") ? "push" : "won";
  const anyStarted = legs.some((s) => s !== "pending");
  return anyStarted ? "live" : "pending";
}
