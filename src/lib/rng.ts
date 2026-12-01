/**
 * Seeded random numbers (Mulberry32), written as a pure step function so the
 * simulation reducer can carry the generator state and stay deterministic:
 * the same seed always produces the same session.
 */

/**
 * Advance the generator one step.
 * @param state current 32-bit generator state
 * @returns the next value in [0, 1) and the new state
 */
export function nextRandom(state: number): { value: number; state: number } {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: s };
}

/**
 * Draw `count` values starting from `seed`.
 * @returns the values and the generator state after the last draw
 */
export function drawMany(seed: number, count: number): { values: number[]; state: number } {
  const values: number[] = [];
  let state = seed;
  for (let i = 0; i < count; i += 1) {
    const r = nextRandom(state);
    values.push(r.value);
    state = r.state;
  }
  return { values, state };
}
