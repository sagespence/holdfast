/**
 * Position arithmetic. R is the result measured in units of the risk taken at
 * entry: +1R means the position made what it stood to lose at its stop.
 */
import type { Position, Side } from './types';

/**
 * Result of a position in R at a given price.
 * @returns (price - entry) / (entry - stop) for a long, mirrored for a short
 */
export function rMultiple(side: Side, entry: number, stop: number, price: number): number {
  const risk = Math.abs(entry - stop);
  if (risk === 0) return 0;
  return side === 'long' ? (price - entry) / risk : (entry - price) / risk;
}

/** Open profit or loss in dollars at the position's last price. */
export function pnlUsd(p: Position): number {
  const move = p.side === 'long' ? p.last - p.entry : p.entry - p.last;
  return move * p.pointValue * p.size;
}

/**
 * Dollars still at risk if the stop fills, measured from the LAST price, not
 * from entry. A position already past its stop on the wrong side has 0 at risk.
 */
export function atRiskUsd(p: Position): number {
  const gap = p.side === 'long' ? p.last - p.stop : p.stop - p.last;
  return Math.max(gap, 0) * p.pointValue * p.size;
}

export interface Totals {
  pnl: number;
  r: number;
  atRisk: number;
}

/** Sum P&L, R and dollars at risk across positions. */
export function totals(positions: Position[]): Totals {
  return positions.reduce<Totals>(
    (acc, p) => ({
      pnl: acc.pnl + pnlUsd(p),
      r: acc.r + rMultiple(p.side, p.entry, p.stop, p.last),
      atRisk: acc.atRisk + atRiskUsd(p),
    }),
    { pnl: 0, r: 0, atRisk: 0 },
  );
}

export interface SizeInput {
  account: number;
  riskPct: number;
  entry: number;
  stop: number;
  pointValue: number;
}

export interface SizeResult {
  /** Whole contracts. Always rounded DOWN, so the risk never exceeds the budget. */
  contracts: number;
  /** Dollars the rule is allowed to lose on this trade. */
  budget: number;
  /** Dollars one contract loses if the stop fills. */
  perContract: number;
  /** Dollars actually risked at the chosen size. */
  risked: number;
  /** Why the size is zero, or null when it is not. */
  reason: string | null;
}

/**
 * Fixed-fractional position size.
 * @returns contracts = floor(account * riskPct% / (|entry - stop| * pointValue))
 */
export function positionSize(input: SizeInput): SizeResult {
  const { account, riskPct, entry, stop, pointValue } = input;
  const budget = account * (riskPct / 100);
  const perContract = Math.abs(entry - stop) * pointValue;
  const bad = (reason: string): SizeResult => ({ contracts: 0, budget, perContract, risked: 0, reason });
  if (![account, riskPct, entry, stop, pointValue].every(Number.isFinite)) return bad('Fill in every field.');
  if (account <= 0 || riskPct <= 0 || pointValue <= 0) return bad('Account, risk and point value must be above zero.');
  if (perContract === 0) return bad('Stop equals entry, so the risk per contract is zero.');
  // Small epsilon so float noise (e.g. 9.999999) does not cost a whole contract.
  const contracts = Math.floor(budget / perContract + 1e-9);
  if (contracts === 0) return bad('One contract risks more than the budget. Widen the budget or tighten the stop.');
  return { contracts, budget, perContract, risked: contracts * perContract, reason: null };
}
