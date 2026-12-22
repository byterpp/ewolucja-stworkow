import { random } from './random.js';
import { randomGenome } from './genes.js';

export const ROUNDS = 4;
/** Who fights whom: four rounds, everyone once in each. → [a, b, seed] */
export function pairs(n, rnd) {
  const out = [];
  for (let r = 0; r < ROUNDS; r++) {
    const list = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = rnd.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    for (let i = 0; i + 1 < n; i += 2) out.push([list[i], list[i + 1], rnd.int(1e6)]);
  }
  return out;
}
/** Always the same eight beginners: beating them by more and more shows progress that a league table can't show. */
export const sparring = () => { const rnd = random(4242); return Array.from({ length: 8 }, () => randomGenome(rnd)); };
