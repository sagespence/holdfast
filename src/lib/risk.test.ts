import { describe, expect, it } from 'vitest';
import { POSITIONS } from './data';
import { atRiskUsd, pnlUsd, positionSize, rMultiple, totals } from './risk';

const es = POSITIONS.find((p) => p.id === 'P-3318')!;
const gc = POSITIONS.find((p) => p.id === 'P-3322')!;

describe('rMultiple', () => {
  it('measures a long against its stop distance', () => {
    expect(rMultiple('long', 100, 90, 120)).toBe(2);
    expect(rMultiple('long', 100, 90, 85)).toBe(-1.5);
  });
  it('mirrors for a short', () => {
    expect(rMultiple('short', 100, 110, 80)).toBe(2);
    expect(rMultiple('short', 100, 110, 105)).toBe(-0.5);
  });
  it('returns 0 when the stop equals entry instead of dividing by zero', () => {
    expect(rMultiple('long', 100, 100, 120)).toBe(0);
  });
});

describe('position dollars', () => {
  it('computes P&L from the last price', () => {
    // (6151.50 - 6142.25) * $50 * 9 contracts
    expect(pnlUsd(es)).toBeCloseTo(4162.5);
    // short: (4188.6 - 4180.1) * $100 * 1
    expect(pnlUsd(gc)).toBeCloseTo(850);
  });
  it('measures risk from the last price to the stop, not from entry', () => {
    // (6151.50 - 6128.75) * $50 * 9
    expect(atRiskUsd(es)).toBeCloseTo(10237.5);
    expect(atRiskUsd(gc)).toBeCloseTo((4213.2 - 4180.1) * 100);
  });
  it('never reports negative risk once price is through the stop', () => {
    expect(atRiskUsd({ ...es, last: es.stop - 5 })).toBe(0);
  });
  it('sums across positions', () => {
    const t = totals([es, gc]);
    expect(t.pnl).toBeCloseTo(4162.5 + 850);
    expect(t.atRisk).toBeCloseTo(atRiskUsd(es) + atRiskUsd(gc));
  });
});

describe('positionSize', () => {
  const base = { account: 1_250_000, riskPct: 0.5, entry: 6152.75, stop: 6139.25, pointValue: 50 };

  it('sizes the example trade to 9 contracts', () => {
    const r = positionSize(base);
    expect(r.budget).toBe(6250);
    expect(r.perContract).toBe(675);
    expect(r.contracts).toBe(9); // 9.26 rounds DOWN
    expect(r.risked).toBe(6075);
    expect(r.reason).toBeNull();
  });

  it('rounds down even when the fraction is large', () => {
    expect(positionSize({ ...base, account: 10 * 675 * 200 - 1, riskPct: 0.5 }).contracts).toBe(9);
  });

  it('keeps an exact fit despite float noise', () => {
    // 0.3% of 225,000 = 675 = exactly one contract
    expect(positionSize({ ...base, account: 225_000, riskPct: 0.3 }).contracts).toBe(1);
  });

  it('never risks more than the budget', () => {
    for (const pct of [0.1, 0.25, 0.5, 1, 2]) {
      const r = positionSize({ ...base, riskPct: pct });
      expect(r.risked).toBeLessThanOrEqual(r.budget + 1e-6);
    }
  });

  it('explains a zero size instead of returning a bad number', () => {
    expect(positionSize({ ...base, stop: base.entry }).reason).toMatch(/zero/);
    expect(positionSize({ ...base, account: 1000 }).reason).toMatch(/more than the budget/);
    expect(positionSize({ ...base, entry: NaN }).reason).toMatch(/every field/);
    expect(positionSize({ ...base, riskPct: -1 }).contracts).toBe(0);
  });

  it('works for a short (stop above entry)', () => {
    expect(positionSize({ ...base, entry: 6139.25, stop: 6152.75 }).contracts).toBe(9);
  });
});
