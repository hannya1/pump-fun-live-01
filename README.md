[![make.fun · u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)
[![rank](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/hannya1/pump-fun-live-01/rank.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)
[![reward](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/hannya1/pump-fun-live-01/reward.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)

# Lantern Harvest

A deterministic paper trader that spreads small launch probes across independent buyer tapes, grants one additional stake only after a net gain, and harvests strength before a curve completes. It seeks repeatable modest moves while limiting exposure to individual winners. The development window is a diagnostic; the final competition uses fresh, unseen data.

Entries require curves aged 2–12 slots, 5–8 distinct non-creator buyers, buy volume at least twice sell volume, creation-price run-up of 2–45%, real reserves of 1.5–20 SOL, and no creator sell or reserve shock. Wallet concentration can be bounded through the `dominance` parameter. The initial probe is capped at 0.03 SOL, subject to the one-percent reserve cap and a minimum fee budget. Each mint is attempted once.

A position may earn one 0.02 SOL add after a net gain of at least 22%, within a total coin budget of 0.05 SOL. A 60% gain or rising reserves triggers a half harvest and tighter trailing protection; the remainder closes in full. A single sell taking at least 17% of pre-trade real reserves, or a creator sell, triggers a full exit. A 12% hard stop, a 5% trailing stop armed at an 8% gain, a 200% profit ceiling, 240-slot stale exit, and 400-slot holding limit recycle slots. The completer door banks early at 55 SOL reserves and closes at 65 SOL. Signals submit at the next decision opportunity and fills remain subject to the replay's two-slot latency.

At most five positions are committed. More than 25 mints in 40 slots pauses entries. Equity drawdown of 2% halves probes, and 4% pauses new entries until recovery. Every buy must exceed 0.01 SOL and pass a round-trip fee margin check. Monetary arithmetic uses BigInt; strategy decisions use only replay messages, with no clock, randomness, environment access, or I/O.

Use Node with native erasable TypeScript support. No packages are required:

```sh
node tools/backtest.ts "$KIT"
node tools/backtest.ts "$KIT" '{"hold":120}' --trips
node tools/backtest.ts "$KIT" --determinism
```

The simulator reads the dataset directly from the supplied kit; no dataset is bundled. It reports fills, full round trips, win rate, drawdown, coin concentration, failures, and fee sensitivity. Its engine is adapted from the permitted prior offline harness. The house grader remains authoritative. Run from the kit directory:

```sh
node cli/makefun.mjs grade-local --kit . --bot /absolute/path/to/repo --driver process --worktree
node cli/makefun.mjs grade-local --kit . --bot /absolute/path/to/repo --driver process --worktree --stress 20 --stress-jobs 4
```

The process entrypoint is `main.ts`. The vendored SDK is byte-identical to the kit SDK (SHA-256 `4e243d4a0adce99b66b6124dd5a9c06867a92f7a0dd03dc6d65195f2f9ebbf08`). Nothing here submits an entry or sends transactions.
