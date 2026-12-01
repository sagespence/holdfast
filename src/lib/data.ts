/**
 * Seed data for the simulated session. Holdfast, the operator and the account
 * are invented. Market codes are standard futures root symbols, used only as
 * labels for made-up numbers.
 */
import type { Position, Rule, TapeKind } from './types';

export const ACCOUNT = { name: 'D. Vance', id: 'HF-4471', balance: 1_250_000 };

export const SEED = 20260910;

/** Session clock starts at 13:22:41. */
export const START_SECS = 13 * 3600 + 22 * 60 + 41;

export const MARKETS: Record<string, { label: string; pointValue: number; tick: number; decimals: number }> = {
  ES: { label: 'Equity index', pointValue: 50, tick: 0.25, decimals: 2 },
  NQ: { label: 'Tech index', pointValue: 20, tick: 0.25, decimals: 2 },
  CL: { label: 'Crude oil', pointValue: 1000, tick: 0.01, decimals: 2 },
  GC: { label: 'Gold', pointValue: 100, tick: 0.1, decimals: 1 },
  ZB: { label: 'Long bond', pointValue: 1000, tick: 0.03125, decimals: 3 },
  '6E': { label: 'Euro currency', pointValue: 125000, tick: 0.00005, decimals: 5 },
};

export const POSITIONS: Position[] = [
  { id: 'P-3318', market: 'ES', side: 'long', size: 9, entry: 6142.25, stop: 6128.75, last: 6151.5, pointValue: 50, tick: 0.25, decimals: 2, rule: 'R-11' },
  { id: 'P-3319', market: 'NQ', side: 'long', size: 3, entry: 22418, stop: 22331, last: 22392.25, pointValue: 20, tick: 0.25, decimals: 2, rule: 'R-11' },
  { id: 'P-3321', market: 'CL', side: 'long', size: 7, entry: 71.42, stop: 70.58, last: 71.88, pointValue: 1000, tick: 0.01, decimals: 2, rule: 'R-14' },
  { id: 'P-3322', market: 'GC', side: 'short', size: 1, entry: 4188.6, stop: 4213.2, last: 4180.1, pointValue: 100, tick: 0.1, decimals: 1, rule: 'R-19' },
];

export const RULES: Rule[] = [
  { id: 'R-11', name: 'Index breakout', markets: ['ES', 'NQ'], state: 'live', says: 'Enters when price makes a new 20 day high.' },
  { id: 'R-14', name: 'Energy pullback', markets: ['CL'], state: 'live', says: 'Enters when price touches the 20 day average and turns.' },
  { id: 'R-19', name: 'Metals range exit', markets: ['GC'], state: 'live', says: 'Enters when price leaves a 40 day quiet range.' },
  { id: 'R-23', name: 'Rates trend', markets: ['ZB', '6E'], state: 'paused', says: 'Enters when the fast average crosses above the slow.' },
];

/**
 * The scripted feed. Lines are fixed rather than random, so the tape never
 * shows an event the session did not contain. `entry: true` marks a signal
 * that would open a trade, which the operator's stop switch can block.
 */
export interface ScriptLine {
  rule: string;
  kind: TapeKind;
  text: string;
  entry?: boolean;
}

export const SCRIPT: ScriptLine[] = [
  { rule: 'R-11', kind: 'eval', text: 'ES 20 day high 6152.75. Close below. No entry.' },
  { rule: 'R-14', kind: 'eval', text: 'CL 20 day average 71.06. Price above, no pullback touch.' },
  { rule: 'R-11', kind: 'stop', text: 'P-3318 stop unchanged at 6128.75. Resting at broker, confirmed.' },
  { rule: 'R-19', kind: 'eval', text: 'GC 40 day range 61.40 against 20 day range 38.20. Not quiet. No entry.' },
  { rule: 'R-11', kind: 'eval', text: 'NQ new 20 day high 22,440.00. Entry condition met.', entry: true },
  { rule: '', kind: 'eval', text: 'Heartbeat. Broker connected, feed live, stops confirmed.' },
  { rule: 'R-23', kind: 'block', text: 'R-23 paused by operator. Evaluated and skipped.' },
  { rule: 'R-14', kind: 'warn', text: 'Data feed gap on CL, 2 bars. Waiting for backfill, no evaluation.' },
  { rule: 'R-14', kind: 'eval', text: 'CL backfill received. Evaluating on corrected bar.' },
  { rule: 'R-14', kind: 'stop', text: 'P-3321 stop unchanged at 70.58. Resting at broker, confirmed.' },
];

/** Tape lines already on screen when the page opens, newest first. */
export const OPENING_TAPE: { time: string; rule: string; kind: TapeKind; text: string }[] = [
  { time: '13:22:41', rule: 'R-11', kind: 'stop', text: 'Stop 6128.75 resting at broker. Working.' },
  { time: '13:22:41', rule: 'R-11', kind: 'fill', text: 'Filled 9 ES at 6142.25. Broker ack 291ms.' },
  { time: '13:22:40', rule: 'R-11', kind: 'order', text: 'BUY 9 ES market. Risk 13.50 pts, 0.5% of account.' },
  { time: '13:22:40', rule: 'R-11', kind: 'eval', text: 'ES 20 day high 6141.75, close 6142.25. Entry condition met.' },
  { time: '13:19:26', rule: 'R-14', kind: 'eval', text: 'CL backfill received. Evaluating on corrected bar.' },
  { time: '13:19:08', rule: 'R-14', kind: 'warn', text: 'Data feed gap on CL, 2 bars. Waiting for backfill, no evaluation.' },
  { time: '13:11:55', rule: 'R-23', kind: 'block', text: 'R-23 paused by operator 11:04:12. No entries. Stops still working.' },
];
