import type { Bot, BotState, Batch, OrderInput } from './vendor/makefun-bot.ts';

export const DEFAULT_PARAMS = Object.freeze({
  minAge: 2, maxAge: 12, buyers: 5, maxBuyers: 8,
  probe: 30_000_000n, add: 20_000_000n, maxCoin: 50_000_000n,
  minReserve: 1_500_000_000n, maxReserve: 20_000_000_000n,
  runup: 4500n, creatorLimit: 1_000_000_000n, dominance: 10000n,
  shock: 1700n, addGain: 2200n, bankGain: 6000n, profitCap: 20000n,
  stop: 1200n, arm: 800n, trail: 500n, hold: 400, stale: 240,
  door: 55_000_000_000n, closeDoor: 65_000_000_000n,
  floodWindow: 40, floodCount: 25, slip: 500,
});
export type Params = { -readonly [K in keyof typeof DEFAULT_PARAMS]: typeof DEFAULT_PARAMS[K] };
const B = 10_000n;
const lesser = (a: bigint, b: bigint) => a < b ? a : b;
type Launch = {
  born: number; creator: string; q: bigint; t: bigint; last: number;
  wallets: Map<string, bigint>; buys: bigint; sells: bigint; creatorBuy: bigint;
  unsafe: boolean; lastBuy: boolean; used: boolean; added: boolean; banked: boolean;
  closing: boolean; opened: number; fees: bigint; high: bigint;
};

/** Stream-driven launch breadth with a bounded winner harvest. No external inputs. */
export function createStrategy(overrides: Partial<Params> = {}): Bot {
  const p = { ...DEFAULT_PARAMS, ...overrides };
  const launches = new Map<string, Launch>();
  let births: number[] = [];
  let peak = 0n;
  return { onBatch(s: BotState, b: Batch): OrderInput[] {
    for (const e of b.events) {
      if (e.event === 'CreateEvent') {
        births.push(e.slot);
        launches.set(e.mint, { born: e.slot, creator: e.creator,
          q: BigInt(e.virtual_quote_reserves), t: BigInt(e.virtual_token_reserves), last: e.slot,
          wallets: new Map(), buys: 0n, sells: 0n, creatorBuy: 0n,
          unsafe: false, lastBuy: false, used: false, added: false, banked: false,
          closing: false, opened: -1, fees: 0n, high: 0n });
      } else if (e.event === 'TradeEvent') {
        const c = launches.get(e.mint);
        if (!c) continue;
        const amount = BigInt(e.sol_amount);
        c.last = e.slot; c.lastBuy = e.is_buy;
        if (e.is_buy) {
          c.buys += amount;
          if (e.user === c.creator) c.creatorBuy += amount;
          else c.wallets.set(e.user, (c.wallets.get(e.user) ?? 0n) + amount);
        } else {
          c.sells += amount;
          if (e.user === c.creator || amount * B >= (BigInt(e.real_quote_reserves) + amount) * p.shock) c.unsafe = true;
        }
      }
    }
    births = births.filter(slot => b.slot - slot <= p.floodWindow);
    for (const f of b.fills) {
      const c = launches.get(f.mint);
      if (!c) continue;
      if (f.status !== 'rejected') c.fees += BigInt(f.tx_fee_lamports);
      if (f.status !== 'filled') continue;
      if (f.side === 'buy' && c.opened < 0) c.opened = f.slot;
      if (f.side === 'sell') {
        const left = s.positions.get(f.mint)?.token_amount ?? 0n;
        c.fees = c.fees * left / (left + BigInt(f.token_amount));
        if (f.client_id.startsWith('harvest')) c.banked = true;
      }
    }
    const occupied = new Set([...s.pending.values()].map(x => x.order.mint));
    const marks = new Map(b.marks.map(m => [m.mint, m]));
    const values = new Map<string, { value: bigint; reserve: bigint }>();
    const tx = s.txFeeLamports();
    let equity = s.cash;
    for (const [mint, h] of s.positions) {
      const cv = s.curves.get(mint)!;
      const m = marks.get(mint);
      const q = m ? BigInt(m.virtual_quote_reserves) : cv.virtual_quote_reserves;
      const t = m ? BigInt(m.virtual_token_reserves) : cv.virtual_token_reserves;
      const reserve = m ? BigInt(m.real_quote_reserves) : cv.real_quote_reserves;
      const gross = lesser(reserve, h.token_amount * q / (t + h.token_amount));
      const value = gross - (gross * 125n + B - 1n) / B - tx;
      values.set(mint, { value, reserve });
      if (value > 0n) equity += value;
    }
    if (!peak) peak = BigInt(s.hello.capital.lamports);
    if (equity > peak) peak = equity;
    const drawdown = (peak - equity) * B / peak;
    const orders: OrderInput[] = [];
    let cash = s.freeCashLamports();
    const buy = (mint: string, desired: bigint) => {
      const amount = lesser(desired, lesser(s.maxBuyLamports(mint) * 98n / 100n, cash - tx));
      const friction = amount * 250n / B + tx * 2n;
      if (amount < 10_000_000n || amount / 10n < friction * 2n || orders.length >= s.hello.caps.max_orders_per_batch) return false;
      orders.push({ side: 'buy', mint, quote_lamports: amount, max_slippage_bps: p.slip });
      cash -= amount + tx; occupied.add(mint); return true;
    };
    for (const [mint, h] of s.positions) {
      const c = launches.get(mint);
      if (!c || occupied.has(mint) || orders.length >= s.hello.caps.max_orders_per_batch) continue;
      const mark = values.get(mint)!;
      const ratio = mark.value * B / (h.cost_lamports + c.fees);
      if (ratio > c.high) c.high = ratio;
      const trail = c.banked || mark.reserve >= p.door ? lesser(p.trail, 350n) : p.trail;
      const close = c.closing || c.unsafe || mark.reserve >= p.closeDoor
        || ratio <= B - p.stop || ratio >= B + p.profitCap
        || (c.high >= B + p.arm && ratio * B <= c.high * (B - trail))
        || b.slot - c.opened >= p.hold || b.slot - c.last >= p.stale;
      const harvest = !close && !c.banked && (ratio >= B + p.bankGain || mark.reserve >= p.door);
      if (close || harvest) {
        orders.push({ side: 'sell', mint, token_amount: harvest ? h.token_amount / 2n : h.token_amount,
          max_slippage_bps: 10_000, client_id: `${harvest ? 'harvest' : 'close'}-${b.seq}-${orders.length}` });
        if (close) c.closing = true;
        occupied.add(mint);
      } else if (!c.added && !c.banked && ratio >= B + p.addGain && c.lastBuy
        && drawdown < 200n && births.length <= p.floodCount && mark.reserve < p.door) {
        if (buy(mint, lesser(p.add, p.maxCoin - h.cost_lamports))) { c.added = true; c.high = B; }
      }
    }
    let count = s.committedPositionCount();
    if (drawdown < 400n && births.length <= p.floodCount) for (const [mint, c] of launches) {
      if (count >= Math.min(5, s.hello.caps.max_open_positions) || orders.length >= s.hello.caps.max_orders_per_batch) break;
      const age = b.slot - c.born;
      if (c.used || c.unsafe || occupied.has(mint) || !c.lastBuy || age < p.minAge || age > p.maxAge) continue;
      const cv = s.curves.get(mint)!;
      if (cv.complete || cv.real_quote_reserves < p.minReserve || cv.real_quote_reserves > p.maxReserve) continue;
      if (c.wallets.size < p.buyers || c.wallets.size > p.maxBuyers || c.creatorBuy > p.creatorLimit || c.buys < 2n * c.sells) continue;
      let largest = 0n;
      for (const a of c.wallets.values()) if (a > largest) largest = a;
      if (largest * B > c.buys * p.dominance) continue;
      const price = cv.virtual_quote_reserves * c.t * B;
      const initial = c.q * cv.virtual_token_reserves;
      if (price < initial * 10_200n || price > initial * (B + p.runup)) continue;
      if (buy(mint, drawdown >= 200n ? p.probe / 2n : p.probe)) { c.used = true; count++; }
    }
    for (const [mint, c] of launches) if (b.slot - c.born > p.maxAge && !s.positions.has(mint) && !occupied.has(mint)) launches.delete(mint);
    return orders;
  } };
}
