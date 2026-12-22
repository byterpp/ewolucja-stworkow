import { random } from './random.js';
import { cross, difference, mutate, randomGenome } from './genes.js';

export const SIZE = { walk: 80, fight: 32 }, ELITE = 5;
/** Every generation has its own dice, so a saved evolution goes on exactly as it would have. */
export const dice = (seed, generation) => random(seed + generation * 7919);

/** Runners learn in four separate schools: one lucky family can't take over everybody, and different ways of walking get their chance. */
export const SCHOOLS = { walk: 4, fight: 1 }, VISIT = 8;
export const first = (kind, rnd, makeName) => Array.from({ length: SIZE[kind] }, (_, i) => ({ genome: randomGenome(rnd), ...makeName(rnd), born: 1, parents: [], school: i % SCHOOLS[kind] }));

/** `crowd` has marks. In every school the best stay, the rest are children of parents who won small tournaments, and there is always a stranger.
 *  Every eighth generation the best of each school moves to the next one as well. */
export function next(kind, crowd, rnd, generation, makeName) {
  const n = SCHOOLS[kind], schools = Array.from({ length: n }, (_, k) => crowd.filter(c => c.school === k).sort((a, b) => b.mark - a.mark)), stay = Math.round(ELITE / n + 0.4), strangers = kind === 'walk' ? 1 : 2, all = [];
  for (let k = 0; k < n; k++) {
    const order = schools[k], out = [], size = order.length;
    for (const c of order) {
      if (out.length === stay) break;
      if (c === order[0] || out.every(o => difference(o.genome, c.genome, kind) > 0.004)) out.push({ ...c, elite: true });
    }
    const guest = n > 1 && generation % VISIT === 0 ? schools[(k + n - 1) % n][0] : null, pick = () => Math.min(rnd.int(size), rnd.int(size), n > 1 ? size : rnd.int(size));
    const win = () => guest && rnd() < 0.3 ? guest : order[pick()];
    while (out.length < size - strangers) {
      const a = win(), b = rnd() < 0.4 ? win() : a, both = a !== b;
      out.push({ genome: mutate(both ? cross(a.genome, b.genome, rnd, kind) : a.genome, rnd, kind), ...makeName(rnd, a), born: generation, parents: both ? [a.id, b.id] : [a.id], school: k });
    }
    while (out.length < size) out.push({ genome: randomGenome(rnd), ...makeName(rnd), born: generation, parents: [], school: k });
    all.push(...out);
  }
  return all;
}
