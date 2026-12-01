/**
 * The simulated session as a pure reducer. Every change to the live screen
 * goes through `simReducer`, which makes the whole session reproducible and
 * testable without timers: one 'tick' action is one simulated second.
 */
import { ACCOUNT, OPENING_TAPE, POSITIONS, SCRIPT, SEED, START_SECS } from './data';
import { clock } from './format';
import { nextRandom } from './rng';
import type { Position, TapeKind, TapeLine } from './types';

/** Prices move every PRICE_EVERY seconds; the scripted tape advances every TAPE_EVERY. */
export const PRICE_EVERY = 2;
export const TAPE_EVERY = 7;
/** The tape keeps at most this many lines. */
export const TAPE_MAX = 140;

export interface SimState {
  secs: number;
  rng: number;
  positions: Position[];
  /** Last move per position id: +1 up, -1 down, 0 none. Drives the tick flash. */
  moves: Record<string, number>;
  /** Increments on every price step, so flashes can restart. */
  priceStep: number;
  tape: TapeLine[];
  nextTapeId: number;
  scriptIndex: number;
  /** True while the operator has stopped new entries. */
  held: boolean;
  /** False while the simulation is paused. */
  running: boolean;
}

export type SimAction =
  | { type: 'tick' }
  | { type: 'toggleHold' }
  | { type: 'setRunning'; running: boolean };

/** Build the opening state. `running` is false when the visitor prefers reduced motion. */
export function initialState(running = true): SimState {
  return {
    secs: START_SECS,
    rng: SEED,
    positions: POSITIONS.map((p) => ({ ...p })),
    moves: {},
    priceStep: 0,
    tape: OPENING_TAPE.map((l, i) => ({ ...l, id: i })),
    nextTapeId: OPENING_TAPE.length,
    scriptIndex: 0,
    held: false,
    running,
  };
}

/** Put a line on top of the tape, trimming the oldest past TAPE_MAX. */
function pushTape(s: SimState, rule: string, kind: TapeKind, text: string): SimState {
  const line: TapeLine = { id: s.nextTapeId, time: clock(s.secs), rule, kind, text };
  return { ...s, tape: [line, ...s.tape].slice(0, TAPE_MAX), nextTapeId: s.nextTapeId + 1 };
}

/** Snap a price to the market's tick size. */
export function snap(price: number, tick: number): number {
  return Math.round(price / tick) * tick;
}

/**
 * Move every price one step. Each move is up to three ticks either way, drawn
 * from the seeded generator, so the walk is the same on every load.
 */
export function stepPrices(s: SimState): SimState {
  let rng = s.rng;
  const moves: Record<string, number> = {};
  const positions = s.positions.map((p) => {
    const r = nextRandom(rng);
    rng = r.state;
    const ticks = Math.round((r.value - 0.5) * 6);
    const next = snap(p.last + ticks * p.tick, p.tick);
    moves[p.id] = Math.sign(next - p.last);
    return { ...p, last: next };
  });
  return { ...s, rng, positions, moves, priceStep: s.priceStep + 1 };
}

/** Advance the script one line. An entry signal is blocked while entries are stopped. */
export function stepTape(s: SimState): SimState {
  const line = SCRIPT[s.scriptIndex % SCRIPT.length];
  let next = { ...s, scriptIndex: s.scriptIndex + 1 };
  next = pushTape(next, line.rule, line.kind, line.text);
  if (line.entry) {
    next = next.held
      ? pushTape(next, line.rule, 'block', 'Entry blocked: new entries are stopped by the operator. Nothing sent.')
      : pushTape(next, line.rule, 'order', `Signal logged on paper only. Size 0.5% of ${ACCOUNT.id}. No order leaves this page.`);
  }
  return next;
}

export function simReducer(s: SimState, a: SimAction): SimState {
  switch (a.type) {
    case 'tick': {
      if (!s.running) return s;
      let next: SimState = { ...s, secs: s.secs + 1 };
      if (next.secs % PRICE_EVERY === 0) next = stepPrices(next);
      if (next.secs % TAPE_EVERY === 0) next = stepTape(next);
      return next;
    }
    case 'toggleHold': {
      const held = !s.held;
      return pushTape(
        { ...s, held },
        '',
        held ? 'block' : 'eval',
        held
          ? 'Operator stopped new entries. Open positions held, stops still working.'
          : 'Operator resumed. Entries re-enabled on live rules.',
      );
    }
    case 'setRunning':
      return { ...s, running: a.running };
    default:
      return s;
  }
}

/** Lines that pass the kind and rule filters. 'all' matches everything. */
export function filterTape(tape: TapeLine[], kind: string, rule: string): TapeLine[] {
  return tape.filter((l) => (kind === 'all' || l.kind === kind) && (rule === 'all' || l.rule === rule));
}
