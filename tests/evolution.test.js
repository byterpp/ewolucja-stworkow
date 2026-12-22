import test from 'node:test';
import assert from 'node:assert/strict';
import { random } from '../src/sim/random.js';
import { WORLDS } from '../src/sim/world.js';
import { encode } from '../src/sim/genes.js';
import { race } from '../src/sim/walk.js';
import { SCHOOLS, SIZE, dice, first, next } from '../src/sim/evolution.js';
import { names } from '../src/names.js';
import { odds } from '../src/odds.js';

const maker = () => { let id = 0; const used = {}; return names(() => ++id, n => used[n] = (used[n] || 0) + 1); };
function evolve(seed, generations) {
  const make = maker(), best = [];
  let crowd = first('walk', dice(seed, 1), make);
  for (let g = 1; ; g++) {
    for (const c of crowd) if (!c.elite) Object.assign(c, race(c.genome, WORLDS.stadion));
    best.push(Math.max(...crowd.map(c => c.mark)));
    if (g === generations) return { crowd, best, far: Math.max(...crowd.map(c => c.score)) };
    crowd = next('walk', crowd, dice(seed, g + 1), g + 1, make);
    assert.equal(crowd.length, SIZE.walk); for (let k = 0; k < SCHOOLS.walk; k++) assert.equal(crowd.filter(c => c.school === k).length, SIZE.walk / SCHOOLS.walk);
  }
}
test('the best mark never falls and people learn to walk', () => {
  let far = 0;  // one start can be unlucky, three together are not
  for (const seed of [1, 3, 7]) { const { best, crowd, far: f } = evolve(seed, 14); for (let i = 1; i < best.length; i++) assert.ok(best[i] >= best[i - 1]); assert.equal(new Set(crowd.map(c => c.name)).size, SIZE.walk); far += f; }
  assert.ok(far > 9, String(far));
});
test('the same seed gives the same people', () => { assert.deepEqual(evolve(9, 3).crowd.map(c => encode(c.genome)), evolve(9, 3).crowd.map(c => encode(c.genome))); });
test('children keep the family name, the second bearer of a name gets a number', () => {
  assert.match(names(() => 1, () => 4)(random(1)).name, / IV$/); assert.equal(maker()(random(1), { family: 3 }).name.split(' ')[1], 'Pierożek');
});
test('better runners pay less, running backwards does not break the odds', () => {
  const o = odds([[20, 10, 1, -30, 0], [18, 12, 0, -5, 1]]);
  assert.ok(o[0] < o[1] && o[1] < o[2] && o.every(v => v >= 1.2 && v <= 15)); assert.ok(odds([[-5, -5, -5], [-1, 0, -2]]).every(v => v > 2 && v < 4));
});
