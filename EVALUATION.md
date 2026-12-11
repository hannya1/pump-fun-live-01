# Local evaluation record

Built locally on 2026-12-11. No network access, submission, or repository initialization was performed by the entry build. No dataset files are included.

## Final simulator measurements

These are **offline simulator results, not authoritative grade-local results**. The harness reads the supplied kit dataset at runtime. Its seed uses the kit's `seed_key` fallback to `bundle_sha256`, phase, and dataset hash. Agreement with grade-local could not be established.

| Measurement | Final simulator value |
|---|---:|
| Net PnL | +0.068275105 SOL |
| Fills | 86 |
| Distinct mints | 39 |
| Full round trips | 39 |
| Win rate | 35.8974% |
| Maximum drawdown | 0.269772% |
| Rejected orders | 4, all max_slippage |
| Failed transactions | 0 |
| Net PnL without failed transactions | +0.068275105 SOL |
| Net PnL at doubled fees | +0.017076588 SOL |
| Top-three share of gross positive coin PnL | 46.8310% |
| Official result_sha256 | unavailable |
| Official stress median / p10 / p90 | unavailable |
| Official stress losing copies / dev rank | unavailable |

Two complete local runs generated identical reply logs, SHA-256 `b19a638612989716c6dd694a1c2d52fef3096b161547facef921a7209de73ff4`. This is a **local reply-log checksum**, not the grader's result digest or a server determinism verdict.

The concentration target (<35%) is missed. The stress gate is unverified. This entry must not be represented as stress robust or as having beaten the +0.15 SOL dev target.

## Experiments and limitations

The initial broad version used 4–24 buyers, 2–32 slots, a 0.02 SOL probe, and an earlier harvest. It lost 0.044600898 SOL in the simulator. Three CLI override variants were then tested; the narrower 5–8 buyer lane was strongest. After the first grader attempt, the strategy file was revised to a 0.03 SOL probe, a 0.02 SOL earned add, 0.05 SOL total cap, a 12% stop, and a longer profit ceiling to reduce premature fee-heavy recycling. A second round tested broader participation and slower exits; those variants had worse fee sensitivity. A third round tested earlier shock exits and lower profit targets. On the corrected kit seed, the stricter 10% shock / 9% stop variant returned +0.037295829 SOL but -0.033674835 SOL at doubled fees, and the age-3 / 12% shock / 15% stop variant returned +0.049782469 SOL with 62.41% top-three concentration. The retained settings performed better on breadth, fee sensitivity, and concentration together. These experiments do not substitute for unseen-window testing.

Early experiments used a competition-slug seed inherited from the reference harness's convention. Inspection of the kit showed its bundle key is authoritative; the simulator was corrected and all final figures above use the corrected derivation. Exploratory numbers from before that correction are not final grade predictions.

Both requested house commands were attempted from the kit directory; the dev command was also retried after the strategy revision and stopped at the same error:

```sh
node cli/makefun.mjs grade-local --kit . --bot /home/hatch/workspace/pump-fun-live-01/repo --driver process --worktree
node cli/makefun.mjs grade-local --kit . --bot /home/hatch/workspace/pump-fun-live-01/repo --driver process --worktree --stress 20 --stress-jobs 4
```

Each verified 38 kit files and read 128058 source events, then stopped before scoring with `makefun grade-local: git init: spawnSync git EPERM`. The grader requires a temporary Git snapshot even when the entry directory is not a Git repository. An escalation attempt was rejected with `approval request failed`. No actual grade, official stress copy, or after-successful-grading revision could be completed. Strategy edits occurred after the attempted grade, with offline backtests afterward.

## Retained parameters

Money below is expressed in lamports; gains, losses, shares, and slippage are basis points. Durations are slots.

```json
{
  "minAge": 2, "maxAge": 12, "buyers": 5, "maxBuyers": 8,
  "probe": "30000000", "add": "20000000", "maxCoin": "50000000",
  "minReserve": "1500000000", "maxReserve": "20000000000",
  "runup": "4500", "creatorLimit": "1000000000", "dominance": "10000",
  "shock": "1700", "addGain": "2200", "bankGain": "6000", "profitCap": "20000",
  "stop": "1200", "arm": "800", "trail": "500", "hold": 400, "stale": 240,
  "door": "55000000000", "closeDoor": "65000000000",
  "floodWindow": 40, "floodCount": 25, "slip": 500
}
```

The wallet-share bound is configurable and defaults to 100%, so no additional concentration exclusion is active beyond the distinct-buyer, creator-budget, flow, shock, and price filters. The drawdown governor is fixed at 200 / 400 bps. The minimum order is 10000000 lamports, and a prospective 10% move must exceed twice the estimated round-trip friction. Positions use actual token amounts on full closes, retrying failed exits after pending orders resolve.

Reproduce the final local measurements with:

```sh
node tools/backtest.ts "$KIT" --determinism
node tools/backtest.ts "$KIT" --trips
```
