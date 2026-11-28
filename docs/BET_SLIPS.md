# Bet slip research (Phase 3 input)

Observations from real DraftKings screenshots (Nov 2026). No images or personal data are stored
in this repo; parser fixtures will be the **text Apple's on-device OCR produces**, scrubbed.

## Bet header

| Field          | Examples                                                           | Notes                                                      |
| -------------- | ------------------------------------------------------------------ | ---------------------------------------------------------- |
| Type           | `9 Pick Parlay`, `2 Pick SGP`, `5 Pick Combo`, `SGPx` badge        | SGPx = parlay that contains SGP groups                     |
| Price          | `+10898`, `+150` (American odds) **or** `4.8%`                     | `%` + "Bought"/"Sell" appears on a different product (TBD) |
| Stake / payout | `Wager: $10.00 To Pay: $1,099.82`, `Bought: $9.96 To Pay: $195.00` |                                                            |
| Status         | `Open` badge; per-leg circle (open) / green check (won)            | Need a lost/settled sample                                 |

## Leg types seen -> how they map to `evaluateLeg` (packages/core/src/legs.ts)

Every type reduces to "a number vs a line", so the existing engine covers all of them:

| Slip text                                          | Kind            | Tracked value                         | Target               |
| -------------------------------------------------- | --------------- | ------------------------------------- | -------------------- |
| `DET Lions` / `To Win`                             | moneyline       | team margin                           | `gt 0` (tie -> push) |
| `SF 49ers -3.5` / `Spread` (or `Spread Alternate`) | spread          | team margin                           | `gt 3.5`             |
| `Under 50.5` / `Total Alternate`                   | total           | combined points                       | `lt 50.5`            |
| `30+` / `Josh Allen Rushing Yards`                 | player alt line | player stat                           | `gte 30`             |
| `Saquon Barkley` / `Anytime TD Scorer`             | anytime TD      | rushing + receiving TDs (NOT passing) | `gte 1`              |

Stats seen: Passing Yards, Rushing Yards, Receiving Yards, Receptions.
DraftKings' own progress bar shows `25+` as a 24.5 line: confirms `N+` = `gte N`.

## Structure the data model must support

- **Nested groups**: a parlay can contain an SGP group (`3 Pick SGP +272` inside a 9-pick parlay).
  The group counts as one parlay leg: it wins only if all its legs win.
- Per-leg odds (`-175`) are optional; group-level odds exist for SGP groups.
- Each leg (or group) shows its game: two team abbreviations + kickoff (`Sun 4:25 PM`,
  `Today 1:00 PM`, device local time) or a live box score / `Final`. That is how a leg is
  matched to an ESPN game.
- Player legs have a jersey image (no text) - the player is identified by name only.

## OCR risks to test

- Long parlays span multiple screens in My Activity -> prefer the sportsbook's **Share** image
  (one image, whole bet).
- Live box scores inside the slip add numbers that must not be mistaken for lines.
- App chrome (balance, nav bar, promos) must be ignored.

## Still needed

- FanDuel and Fanatics samples.
- A settled bet with a **lost** leg, and a voided/pushed leg if one exists.
