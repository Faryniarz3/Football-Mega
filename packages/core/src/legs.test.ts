import { describe, expect, it } from "vitest";
import { evaluateLeg, rollUpBet } from "./legs.js";

describe("evaluateLeg", () => {
  it("tracks a 100+ rushing yards leg mid-game", () => {
    const p = evaluateLeg(67, { op: "gte", value: 100 }, "live");
    expect(p.status).toBe("live_not_hitting");
    expect(p.remaining).toBe(33);
  });

  it("100+ is hit at exactly 100", () => {
    expect(evaluateLeg(100, { op: "gte", value: 100 }, "final").status).toBe("won");
  });

  it("Over 99.5 needs 100", () => {
    expect(evaluateLeg(99, { op: "gt", value: 99.5 }, "live").remaining).toBe(1);
    expect(evaluateLeg(100, { op: "gt", value: 99.5 }, "final").status).toBe("won");
  });

  it("whole-number strict line landing exactly is a push", () => {
    expect(evaluateLeg(100, { op: "gt", value: 100 }, "final").status).toBe("push");
    expect(evaluateLeg(5, { op: "lt", value: 5 }, "final").status).toBe("push");
  });

  it("live 'hitting' is not final (rushing yards can go negative)", () => {
    expect(evaluateLeg(105, { op: "gte", value: 100 }, "live").status).toBe("live_hitting");
  });

  it("under leg shows cushion remaining", () => {
    const p = evaluateLeg(40, { op: "lt", value: 49.5 }, "live");
    expect(p.status).toBe("live_hitting");
    expect(p.remaining).toBe(9); // can gain 9 more (to 49) and still win
  });

  it("pre-game is pending; missing stats while live is unknown", () => {
    expect(evaluateLeg(null, { op: "gte", value: 1 }, "pre").status).toBe("pending");
    expect(evaluateLeg(null, { op: "gte", value: 1 }, "live").status).toBe("unknown");
  });
});

describe("rollUpBet", () => {
  it("one lost leg loses the parlay", () => {
    expect(rollUpBet(["won", "lost", "live_hitting"])).toBe("lost");
  });
  it("pushed legs drop out", () => {
    expect(rollUpBet(["won", "push"])).toBe("won");
    expect(rollUpBet(["push", "push"])).toBe("push");
  });
  it("live vs pending", () => {
    expect(rollUpBet(["pending", "live_not_hitting"])).toBe("live");
    expect(rollUpBet(["pending", "pending"])).toBe("pending");
  });
});
