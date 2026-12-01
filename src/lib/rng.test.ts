import { describe, expect, it } from 'vitest';
import { drawMany, nextRandom } from './rng';

describe('seeded generator', () => {
  it('repeats exactly for the same seed', () => {
    expect(drawMany(42, 50).values).toEqual(drawMany(42, 50).values);
  });

  it('differs for a different seed', () => {
    expect(drawMany(42, 5).values).not.toEqual(drawMany(43, 5).values);
  });

  it('stays in [0, 1)', () => {
    for (const v of drawMany(20260910, 2000).values) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('carries its state forward one step at a time', () => {
    const a = nextRandom(7);
    const b = nextRandom(a.state);
    expect(drawMany(7, 2).values).toEqual([a.value, b.value]);
  });
});
