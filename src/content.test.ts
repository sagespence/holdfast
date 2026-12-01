// @vitest-environment node
/**
 * Content guard. This is a public demo on simulated data, so the shipped
 * source must not name a cryptocurrency or coin, and must keep its
 * "not advice" notice.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const BANNED = /\b(crypto\w*|bitcoin|btc|ethereum|eth|solana|sol|dogecoin|doge|xrp|usdt|usdc|tether|altcoin|stablecoin|token(s)?|coin(s)?|binance|coinbase)\b/i;

/** Return the first banned word found in `text`, or null. */
export function findBanned(text: string): string | null {
  const m = text.match(BANNED);
  return m ? m[0] : null;
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name: string) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

const ROOT = process.cwd();
const SHIPPED = [...files(join(ROOT, 'src')).filter((f) => !f.endsWith('content.test.ts')), join(ROOT, 'index.html')];

describe('content guard', () => {
  it('catches a planted coin name (the guard can fail)', () => {
    expect(findBanned('Long BTC at the open')).toBe('BTC');
    expect(findBanned('a crypto desk')).toBe('crypto');
    expect(findBanned('Long ES at the open')).toBeNull();
  });

  it('finds no coin names anywhere in the shipped source', () => {
    expect(SHIPPED.length).toBeGreaterThan(5);
    const hits = SHIPPED.map((f) => [f, findBanned(readFileSync(f, 'utf8'))]).filter(([, h]) => h);
    expect(hits).toEqual([]);
  });

  it('keeps the not-advice notice in the app shell', () => {
    expect(readFileSync(join(ROOT, 'src', 'App.tsx'), 'utf8')).toMatch(/Simulated data, not advice/);
  });
});
