import { createStrategy, DEFAULT_PARAMS, type Params } from '../strategy.ts';
import { loadDataset, makeHello, phaseSeed, simulate } from './sim.ts';
import { createHash } from 'node:crypto';
const kit = process.argv[2];
if (!kit) throw new Error('usage: node tools/backtest.ts <kit> [params JSON] [--trips]');
const raw = process.argv.find(x => x.startsWith('{'));
const overrides = raw ? JSON.parse(raw) : {};
for (const key of Object.keys(overrides)) {
  if (!(key in DEFAULT_PARAMS)) throw new Error(`unknown parameter ${key}`);
  if (typeof DEFAULT_PARAMS[key as keyof Params] === 'bigint') overrides[key] = BigInt(overrides[key]);
}
const params = { ...DEFAULT_PARAMS, ...overrides };
const ds = loadDataset(kit);
const hello = makeHello(phaseSeed(ds.seedKey, ds.phase, ds.sha256));
const actions = createHash('sha256');
const r = simulate(ds, hello, createStrategy(params), { onReply: r => actions.update(JSON.stringify(r)+'\n') });
const actionHash = actions.digest('hex');
const sol = (x: bigint) => (Number(x) / 1e9).toFixed(9);
const positives = [...r.perMint.values()].filter(x => x > 0n).sort((a,b) => a > b ? -1 : 1);
const total = positives.reduce((a,b) => a+b, 0n);
const top3 = positives.slice(0,3).reduce((a,b) => a+b, 0n);
console.log(JSON.stringify({netSOL: sol(r.netPnl), fills:r.fills, coins:r.mints, trips:r.trips.length,
  winRate: r.trips.filter(t=>t.pnl>0n).length / r.trips.length, maxDD:r.maxDrawdown,
  top3: total ? Number(top3)/Number(total) : null, rejected:r.rejected, failed:r.failed, reasons:r.rejectReasons}));
const noFail = simulate(ds, hello, createStrategy(params), {failKey:null});
const double = simulate(ds, hello, createStrategy(params), {feeMultiplier:2n});
console.log(`without failed txs ${sol(noFail.netPnl)} SOL; at 2x fees ${sol(double.netPnl)} SOL`);
if (process.argv.includes('--determinism')) {
  const repeat = createHash('sha256');
  simulate(ds, hello, createStrategy(params), { onReply: r => repeat.update(JSON.stringify(r)+'\n') });
  if (repeat.digest('hex') !== actionHash) throw new Error('action logs differ');
  console.log(`local action logs match byte for byte; SHA-256 ${actionHash}`);
}
if (process.argv.includes('--trips')) for (const t of r.trips) console.log(t.mint,t.open,t.close-t.open,sol(t.pnl));
