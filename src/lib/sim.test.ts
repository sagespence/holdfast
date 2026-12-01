import { describe, expect, it } from 'vitest';
import { POSITIONS, SCRIPT } from './data';
import { filterTape, initialState, PRICE_EVERY, simReducer, TAPE_EVERY, TAPE_MAX, type SimState } from './sim';

function run(s: SimState, ticks: number): SimState {
  for (let i = 0; i < ticks; i += 1) s = simReducer(s, { type: 'tick' });
  return s;
}

describe('simulation', () => {
  it('is deterministic: two runs of the same length agree', () => {
    expect(run(initialState(), 60)).toEqual(run(initialState(), 60));
  });

  it('advances the clock one second per tick', () => {
    const s0 = initialState();
    expect(run(s0, 5).secs).toBe(s0.secs + 5);
  });

  it('does nothing while paused', () => {
    const s0 = initialState(false);
    expect(run(s0, 30)).toBe(s0);
  });

  it('moves prices only in whole ticks', () => {
    const s = run(initialState(), PRICE_EVERY * 25);
    s.positions.forEach((p, i) => {
      const ticks = (p.last - POSITIONS[i].last) / p.tick;
      expect(Math.abs(ticks - Math.round(ticks))).toBeLessThan(1e-6);
    });
  });

  it('never changes entry, stop or size', () => {
    const s = run(initialState(), 200);
    s.positions.forEach((p, i) => {
      expect([p.entry, p.stop, p.size]).toEqual([POSITIONS[i].entry, POSITIONS[i].stop, POSITIONS[i].size]);
    });
  });

  it('plays the script in order on the tape', () => {
    const s0 = initialState();
    // Run until the first scripted line lands.
    let s = s0;
    while (s.scriptIndex === 0) s = simReducer(s, { type: 'tick' });
    expect(s.secs % TAPE_EVERY).toBe(0);
    expect(s.tape[0].text).toBe(SCRIPT[0].text);
  });

  it('caps the tape length', () => {
    expect(run(initialState(), TAPE_EVERY * 400).tape.length).toBe(TAPE_MAX);
  });
});

describe('stop new entries', () => {
  const entryAt = SCRIPT.findIndex((l) => l.entry);

  function runToEntry(s: SimState): SimState {
    while (s.scriptIndex <= entryAt) s = simReducer(s, { type: 'tick' });
    return s;
  }

  it('logs the switch on the tape', () => {
    const s = simReducer(initialState(), { type: 'toggleHold' });
    expect(s.held).toBe(true);
    expect(s.tape[0]).toMatchObject({ kind: 'block' });
    expect(s.tape[0].text).toMatch(/stopped new entries/);
    const back = simReducer(s, { type: 'toggleHold' });
    expect(back.held).toBe(false);
    expect(back.tape[0].text).toMatch(/resumed/);
  });

  it('lets an entry signal through when not held', () => {
    const s = runToEntry(initialState());
    expect(s.tape[0].kind).toBe('order');
  });

  it('blocks the same entry signal when held', () => {
    const s = runToEntry(simReducer(initialState(), { type: 'toggleHold' }));
    expect(s.tape[0].kind).toBe('block');
    expect(s.tape[0].text).toMatch(/Entry blocked/);
  });
});

describe('filterTape', () => {
  const tape = initialState().tape;
  it('passes everything on all/all', () => {
    expect(filterTape(tape, 'all', 'all')).toHaveLength(tape.length);
  });
  it('filters by kind and rule together', () => {
    const out = filterTape(tape, 'warn', 'R-14');
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((l) => l.kind === 'warn' && l.rule === 'R-14')).toBe(true);
    expect(filterTape(tape, 'warn', 'R-11')).toHaveLength(0);
  });
});
