import { describe, expect, it } from 'vitest';
import { curvePaths, drawdownAt, nearestIndex, pointAt, replay, tradeR } from './backtest';
import { TRADES } from './trades';

const ALL = ['ES', 'NQ', 'CL', 'GC', 'ZB', '6E'];

describe('replay over the full recorded set', () => {
  const s = replay(TRADES, { markets: ALL, year: 'all', cap: null });

  // These figures are the ones the original static console printed for the
  // same 96 trades, so the port must reproduce them.
  it('matches the published figures', () => {
    expect(s.n).toBe(96);
    expect(s.n - s.wins).toBe(57);
    expect(s.total).toBeCloseTo(34.8, 1);
    expect(s.maxDrawdown).toBeCloseTo(-16.7, 1);
    expect(s.longestFlat).toBe(38);
    expect(s.gaps).toBe(2);
    expect(s.expectancy).toBeCloseTo(0.36, 2);
  });

  it('ends the curve at the total', () => {
    expect(s.curve).toHaveLength(96);
    expect(s.curve[95]).toBeCloseTo(s.total);
  });
});

describe('replay filters', () => {
  it('keeps only the chosen markets and year', () => {
    const s = replay(TRADES, { markets: ['ES'], year: '2025', cap: null });
    expect(s.n).toBeGreaterThan(0);
    expect(s.trades.every((t) => t.m === 'ES' && t.d.startsWith('2025'))).toBe(true);
  });

  it('returns an empty, zeroed result with no markets', () => {
    const s = replay(TRADES, { markets: [], year: 'all', cap: null });
    expect(s).toMatchObject({ n: 0, total: 0, winRate: 0, expectancy: 0, maxDrawdown: 0 });
  });

  it('caps every winner at the target and leaves losers alone', () => {
    const uncapped = replay(TRADES, { markets: ALL, year: 'all', cap: null });
    const capped = replay(TRADES, { markets: ALL, year: 'all', cap: 2 });
    expect(Math.max(...capped.rs)).toBeLessThanOrEqual(2);
    expect(capped.rs.filter((r) => r < 0)).toEqual(uncapped.rs.filter((r) => r < 0));
    expect(capped.total).toBeLessThan(uncapped.total);
  });

  it('tradeR reads a gap-through loss at its real fill', () => {
    const worst = Math.min(...TRADES.map((t) => tradeR(t, null)));
    expect(worst).toBeLessThan(-1);
  });
});

describe('curvePaths', () => {
  it('returns empty paths for no points', () => {
    expect(curvePaths([], 100, 50, 5).line).toBe('');
  });

  it('starts at the left pad and ends at the right pad', () => {
    const p = curvePaths([1, -1, 2], 100, 50, 10);
    expect(p.line.startsWith('M10.0,')).toBe(true);
    expect(p.line).toMatch(/L90\.0,[\d.]+$/);
    expect(p.drawdown.endsWith('Z')).toBe(true);
  });

  it('puts the zero line inside the chart', () => {
    const p = curvePaths([1, -1, 2], 100, 50, 10);
    expect(p.zeroY).toBeGreaterThan(10);
    expect(p.zeroY).toBeLessThan(40);
  });
});

describe('chart hover helpers', () => {
  it('maps chart x to the nearest trade and clamps at the edges', () => {
    expect(nearestIndex(10, 96, 900, 10)).toBe(0);
    expect(nearestIndex(890, 96, 900, 10)).toBe(95);
    expect(nearestIndex(-50, 96, 900, 10)).toBe(0);
    expect(nearestIndex(5000, 96, 900, 10)).toBe(95);
    expect(nearestIndex(450, 0, 900, 10)).toBeNull();
  });

  it('places a point on the same scale as the drawn line', () => {
    const pts = [1, -1, 2];
    const p = pointAt(pts, 2, 100, 50, 10);
    expect(curvePaths(pts, 100, 50, 10).line.endsWith(`${p.x.toFixed(1)},${p.y.toFixed(1)}`)).toBe(true);
  });

  it('reads the drawdown at a point from the running peak', () => {
    const pts = [1, 3, 2, 0.5, 4];
    expect(drawdownAt(pts, 1)).toBe(0);
    expect(drawdownAt(pts, 3)).toBe(-2.5);
    expect(drawdownAt(pts, 4)).toBe(0);
    expect(drawdownAt([-1, -2], 1)).toBe(-2);
  });
});
