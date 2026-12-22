// How fast do people learn to walk? node narzedzia/pomiar.js [world] [generations] [seed]
import { WORLDS } from '../src/sim/world.js';
import { race } from '../src/sim/walk.js';
import { dice, first, next } from '../src/sim/evolution.js';
import { encode } from '../src/sim/genes.js';

const [world = 'stadion', generations = 60, seed = 1] = process.argv.slice(2), line = [], t0 = performance.now();
let id = 0, crowd = first('walk', dice(+seed, 1), (_, p) => ({ id: ++id, family: p ? p.family : id }));
for (let g = 1; ; g++) {
  for (const c of crowd) if (c.score === undefined || !c.elite) Object.assign(c, race(c.genome, WORLDS[world]));
  crowd.sort((a, b) => b.mark - a.mark);
  if (g === 1 || g % 15 === 0) line.push(`${g}:${crowd[0].score.toFixed(1)}/${crowd[crowd.length >> 1].score.toFixed(1)}`);
  if (g >= +generations) break;
  crowd = next('walk', crowd, dice(+seed, g + 1), g + 1, (_, p) => ({ id: ++id, family: p ? p.family : id }));
}
console.log(world, 'start', seed, line.join('  '), '|', ((performance.now() - t0) / generations).toFixed(0), 'ms/pok.', process.env.KOD ? encode(crowd[0].genome) : '');
