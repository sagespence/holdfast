/** Shared types for the dashboard. Every value in this app is invented. */

export type Side = 'long' | 'short';

/** One open position. `last` moves on the simulated feed; everything else is fixed. */
export interface Position {
  id: string;
  market: string;
  side: Side;
  /** Number of contracts. */
  size: number;
  entry: number;
  stop: number;
  last: number;
  /** Dollar value of a one-point move for one contract. */
  pointValue: number;
  /** Smallest price step the market trades in. */
  tick: number;
  /** Decimal places shown for prices. */
  decimals: number;
  rule: string;
}

/** One closed trade in the recorded demonstration set. */
export interface Trade {
  d: string;
  m: string;
  side: Side;
  e: number;
  s: number;
  x: number;
}

export type TapeKind = 'eval' | 'order' | 'fill' | 'stop' | 'warn' | 'block';

/** One line on the event tape. */
export interface TapeLine {
  id: number;
  time: string;
  rule: string;
  kind: TapeKind;
  text: string;
}

export type RuleState = 'live' | 'paper' | 'paused';

export interface Rule {
  id: string;
  name: string;
  markets: string[];
  state: RuleState;
  says: string;
}
