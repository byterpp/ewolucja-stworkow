import test from 'node:test';
import assert from 'node:assert/strict';
import { random } from '../src/sim/random.js';
import { PARTS, TABLE, cross, decode, difference, encode, mutate, randomGenome } from '../src/sim/genes.js';

const many = (n, seed) => { const rnd = random(seed); return Array.from({ length: n }, () => { let g = randomGenome(rnd); for (let k = 0; k < 5; k++) g = mutate(g, rnd, k % 2 ? 'walk' : 'fight'); return g; }); };

test('genes stay between 0 and 1 and the short text gives back exactly the same person', () => {
  for (const g of many(200, 1)) { for (const p of PARTS) assert.ok(g[p].length === TABLE[p].length && g[p].every(v => v >= 0 && v <= 1)); assert.deepEqual(decode(encode(g)), g); }
});
test('broken links are refused', () => {
  const good = encode(many(1, 2)[0]);
  for (const s of ['', 'abc', good.slice(1), good + 'A', good.replace(/^./, '!'), undefined, null]) assert.equal(decode(s), null);
});
test('a child of a runner keeps its boxing, a child of a boxer keeps its running, and parents do not change', () => {
  const rnd = random(3), [a, b] = many(2, 4), before = encode(a);
  for (let i = 0; i < 30; i++) {
    assert.deepEqual(mutate(a, rnd, 'walk').fight, a.fight); assert.deepEqual(mutate(a, rnd, 'fight').walk, a.walk); assert.deepEqual(cross(a, b, rnd, 'walk').fight, a.fight);
  }
  assert.equal(encode(a), before); assert.equal(difference(a, a, 'walk'), 0); assert.ok(difference(a, b, 'walk') > 0);
});
