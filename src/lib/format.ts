/** Display formatting. Pure functions, no locale surprises: always en-US. */

/** Signed whole dollars: +$4,162 or -$1,545. Rounds to $0 without a sign. */
export function signedUsd(v: number): string {
  const n = Math.round(v);
  if (n === 0) return '$0';
  return (n < 0 ? '-' : '+') + '$' + Math.abs(n).toLocaleString('en-US');
}

/** Unsigned whole dollars: $26,322. */
export function usd(v: number): string {
  return '$' + Math.round(v).toLocaleString('en-US');
}

/** R with one decimal and a sign: +1.3R, -0.4R. */
export function rFmt(v: number): string {
  const fixed = v.toFixed(1);
  if (fixed === '-0.0' || fixed === '0.0') return '0.0R';
  return (v > 0 ? '+' : '') + fixed + 'R';
}

/** A price at a fixed number of decimals with thousands separators. */
export function price(v: number, decimals: number): string {
  return v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Seconds since midnight as HH:MM:SS. */
export function clock(secs: number): string {
  const s = ((secs % 86400) + 86400) % 86400;
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
