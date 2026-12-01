import { describe, expect, it } from 'vitest';
import { clock, price, rFmt, signedUsd, usd } from './format';

describe('format', () => {
  it('signs dollars and drops the sign at zero', () => {
    expect(signedUsd(4162.5)).toBe('+$4,163');
    expect(signedUsd(-1545)).toBe('-$1,545');
    expect(signedUsd(-0.3)).toBe('$0');
  });
  it('formats plain dollars', () => {
    expect(usd(1250000)).toBe('$1,250,000');
  });
  it('formats R without a negative zero', () => {
    expect(rFmt(1.26)).toBe('+1.3R');
    expect(rFmt(-0.04)).toBe('0.0R');
    expect(rFmt(-0.44)).toBe('-0.4R');
  });
  it('formats prices to fixed decimals', () => {
    expect(price(22392.25, 2)).toBe('22,392.25');
    expect(price(1.1, 5)).toBe('1.10000');
  });
  it('formats and wraps the clock', () => {
    expect(clock(13 * 3600 + 22 * 60 + 41)).toBe('13:22:41');
    expect(clock(86400 + 5)).toBe('00:00:05');
  });
});
