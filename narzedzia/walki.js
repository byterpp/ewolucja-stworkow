// Do fighters get better? node narzedzia/walki.js [generations] [seed]
import { bout } from '../src/sim/fight.js';
import { dice, first, next } from '../src/sim/evolution.js';
import { pairs, sparring } from '../src/sim/league.js';

const [generations = 30, seed = 1] = process.argv.slice(2), partners = sparring(), t0 = performance.now();
let id = 0, crowd = first('fight', dice(+seed, 1), (_, p) => ({ id: ++id, family: p ? p.family : id })), old = null;
const test = (g, list) => { let win = 0, lead = 0, ko = 0, thrown = 0, hits = 0, time = 0; list.forEach((p, i) => { const r = bout(g, p, 100 + i); win += r.a.win; lead += r.a.lead; ko += r.ko; thrown += r.a.thrown; hits += r.a.hits; time += r.time; }); const n = list.length; return `wygrane ${win}/${n} przewaga ${(lead / n).toFixed(0)} KO ${ko} ciosy ${(hits / n).toFixed(0)}/${(thrown / n).toFixed(0)} czas ${(time / n).toFixed(0)}`; };
for (let g = 1; ; g++) {
  for (const c of crowd) c.mark = 0;
  for (const [a, b, s] of pairs(crowd.length, dice(+seed + 5, g))) { const r = bout(crowd[a].genome, crowd[b].genome, s); crowd[a].mark += r.a.mark; crowd[b].mark += r.b.mark; }
  crowd.sort((a, b) => b.mark - a.mark);
  if (g === 1) old = crowd.slice(0, 6).map(c => c.genome);
  if (g === 1 || g % 10 === 0) console.log('start', seed, 'pok.', g, '| nowicjusze:', test(crowd[0].genome, partners), '| najlepsi z 1. pok.:', test(crowd[0].genome, old));
  if (g >= +generations) break;
  crowd = next('fight', crowd, dice(+seed, g + 1), g + 1, (_, p) => ({ id: ++id, family: p ? p.family : id }));
}
console.log('ms/pok.', ((performance.now() - t0) / generations).toFixed(0));
