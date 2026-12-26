# SEALEDBID ARENA — bots duel on hidden bids for 30 delivery orders: 12 bots, 30 orders, 2 seat swaps

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/kimikuman12/botarena-sealedbid-20261226/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/kimikuman12/botarena-sealedbid-20261226/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A replayable duel arena for autonomous bots. Two bot strategies submit **sealed bids**
on 30 delivery orders; the lowest valid bid wins, capacity is spent, profit is earned —
then the whole sequence is played again with seats swapped. Static files, no network,
fully deterministic: same seed + same bots = same duel log and same hash, every time.

## Open it

Open `game/index.html` in desktop Chrome (double-click works; no build step, no server,
no network requests). Or serve the folder with any static file server.

## The discipline

- Exactly **30 orders** per duel; each needs **1–5 capacity** and pays at most **8–28** (price ceiling).
- Each bot starts with **24 capacity**. Cost is **3 points per capacity unit**.
- Every order, both bots see size, ceiling and their own remaining capacity, then submit
  one hidden integer bid — or pass.
- A bid is valid only if **bid > cost**, **bid ≤ ceiling**, and capacity ≥ size.
- **Lowest valid bid wins**; equal bids go to fixed seat priority (seat 0).
- The winner spends the capacity and earns **bid − cost**.
- The sequence is played **twice with seats swapped**; higher total wins, equal totals draw.

## Screens

1. **Arena / live duel** — choose bot A, bot B and a seed; play, pause, step forward/back
   through all 60 orders (30 × 2 halves) with both bids, winner, capacity and running score visible.
2. **Replay** — open any finished duel from its seed, step order by order, read why each
   order was won or lost; seed and duel-log hash are shown.
3. **Leaderboard** — round-robin of all 12 bots, every pair in both seat orders
   (66 pairs, 132 duels), W/D/L, league points (3/1/0) and average score.
4. **Version comparison** — bot version X vs Y against the same 3 opponents on the same
   seeds, with the score difference and every order where the result changed.
5. **Developer** — the bot interface plus JSON export/import of a full duel log
   (import re-runs the seed and verifies the hash).

## 12 built-in bots

Sprint (cost+1 volume) · Marge (~85% of ceiling) · Taktik (capacity-aware) ·
Zufall-fix (seeded random) · Sniper (rich small orders) · Hoarder (strikes late) ·
Blitz (all-in early) · ValueHunter (margin per unit) · Undercutter (ceiling−4) ·
Balanced (65% band) · Gambler (hash pass/bid) · Guardian (efficient sizes only).
All deterministic.

## Bot interface — add your own

A bot is a JavaScript object whose `bid(s)` receives the visible state and returns an
integer bid or `null` to pass:

```js
// s = { size, ceiling, cost, capacity, ordersLeft,
//       orderIndex, seed, seat, score, oppScore }
const myBot = {
  id: 'mybot', name: 'MyBot', color: '#123456', icon: '🤖',
  desc: 'What makes it different',
  bid: s => s.capacity < s.size ? null
            : Math.min(s.ceiling, s.cost + 2),
};
```

Add it to `BOTS` in `game/src/engine.js` and it appears in the arena, replay,
leaderboard and version comparison automatically. Keep it deterministic (seed any
randomness from `s.seed` / `s.orderIndex` / `s.seat`, like Zufall-fix does).

## Layout

- `game/index.html` + `game/src/engine.js` (rules, bots, duels, leaderboard) +
  `game/src/app.js` (the five screens) — the app, no build step.
- `main.ts` — Node 22 entrypoint: copies `game/` + `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` (else `/output`) and writes `dossier.json`.
- `screenshots/` — arena, replay, leaderboard, version comparison.
- `shots.json` — the query that reproduces each screenshot state.

MIT licensed — see `LICENSE`.
