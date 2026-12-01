/**
 * Replay of the recorded set. What can be recomputed from a fill (date,
 * market, side, entry, stop, exit) is computed exactly here: market choice,
 * a year window and a profit-target cap. Anything that would need the price
 * history between fills is out of scope, and the screen says so.
 */
import type { Trade } from './types';
import { rMultiple } from './risk';

export interface ReplayFilter {
  markets: string[];
  /** 'all' or a four-digit year. */
  year: string;
  /** Profit target in R, or null for no cap. */
  cap: number | null;
}

export interface ReplayStats {
  trades: Trade[];
  rs: number[];
  /** Running total after each trade. */
  curve: number[];
  n: number;
  wins: number;
  winRate: number;
  expectancy: number;
  total: number;
  /** Worst peak-to-trough drop, as a negative number (or 0). */
  maxDrawdown: number;
  /** Most consecutive trades spent below a previous high. */
  longestFlat: number;
  /** Losses bigger than 1R: price gapped through the stop. */
  gaps: number;
}

/** R of one trade, capped at the target when one is set. */
export function tradeR(t: Trade, cap: number | null): number {
  const r = rMultiple(t.side, t.e, t.s, t.x);
  return cap !== null && r > cap ? cap : r;
}

/** Filter the set and compute every number the replay screen shows. */
export function replay(all: Trade[], f: ReplayFilter): ReplayStats {
  const trades = all.filter((t) => f.markets.includes(t.m) && (f.year === 'all' || t.d.startsWith(f.year)));
  const rs = trades.map((t) => tradeR(t, f.cap));
  const curve: number[] = [];
  let eq = 0;
  let peak = 0;
  let maxDrawdown = 0;
  let high = 0;
  let since = 0;
  let longestFlat = 0;
  for (const r of rs) {
    eq += r;
    curve.push(eq);
    peak = Math.max(peak, eq);
    maxDrawdown = Math.min(maxDrawdown, eq - peak);
    if (eq >= high - 1e-9) {
      high = eq;
      since = 0;
    } else {
      since += 1;
      longestFlat = Math.max(longestFlat, since);
    }
  }
  const n = rs.length;
  const wins = rs.filter((r) => r > 0).length;
  const total = rs.reduce((a, b) => a + b, 0);
  return {
    trades,
    rs,
    curve,
    n,
    wins,
    winRate: n ? wins / n : 0,
    expectancy: n ? total / n : 0,
    total,
    maxDrawdown,
    longestFlat,
    gaps: rs.filter((r) => r < -1.001).length,
  };
}

export interface CurvePaths {
  line: string;
  drawdown: string;
  zeroY: number;
}

/**
 * SVG path data for the equity line and the shaded drawdown area (the gap
 * between the running peak and the line).
 */
export function curvePaths(pts: number[], width: number, height: number, pad: number): CurvePaths {
  if (pts.length === 0) return { line: '', drawdown: '', zeroY: height / 2 };
  const lo = Math.min(0, ...pts);
  const hi = Math.max(0, ...pts);
  const span = hi - lo || 1;
  const X = (i: number) => pad + (width - 2 * pad) * (i / Math.max(pts.length - 1, 1));
  const Y = (v: number) => pad + (height - 2 * pad) * (1 - (v - lo) / span);
  const f = (v: number) => v.toFixed(1);
  const line = 'M' + pts.map((v, i) => `${f(X(i))},${f(Y(v))}`).join(' L');
  let pk = -Infinity;
  const under = pts.map((v, i) => {
    pk = Math.max(pk, v);
    return { x: X(i), y: Y(v), peakY: Y(pk) };
  });
  const top = under.map((u) => `${f(u.x)},${f(u.peakY)}`).join(' L');
  const bottom = [...under].reverse().map((u) => `${f(u.x)},${f(u.y)}`).join(' L');
  return { line, drawdown: `M${top} L${bottom} Z`, zeroY: Y(0) };
}

/** Index of the point nearest to chart x (in viewBox units), or null when there are no points. */
export function nearestIndex(x: number, n: number, width: number, pad: number): number | null {
  if (n <= 0) return null;
  if (n === 1) return 0;
  const i = Math.round(((x - pad) / (width - 2 * pad)) * (n - 1));
  return Math.min(n - 1, Math.max(0, i));
}

/** Chart position of point i, on the same scale curvePaths uses. */
export function pointAt(pts: number[], i: number, width: number, height: number, pad: number): { x: number; y: number } {
  const lo = Math.min(0, ...pts);
  const hi = Math.max(0, ...pts);
  const span = hi - lo || 1;
  return {
    x: pad + (width - 2 * pad) * (i / Math.max(pts.length - 1, 1)),
    y: pad + (height - 2 * pad) * (1 - (pts[i] - lo) / span),
  };
}

/** How far point i sits below the highest running total reached so far (0 or negative). */
export function drawdownAt(pts: number[], i: number): number {
  const peak = Math.max(0, ...pts.slice(0, i + 1));
  return pts[i] - peak;
}
