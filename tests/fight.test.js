import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS } from '../src/sim/genes.js';
import { PELVIS } from '../src/sim/person.js';
import { BOUT, Bout, MOVES, RING, bout } from '../src/sim/fight.js';
import { pairs, sparring } from '../src/sim/league.js';
import { random } from '../src/sim/random.js';

const list = sparring();
test('every action a fighter can choose has a move', () => { assert.deepEqual([...ACTIONS].sort(), Object.keys(MOVES).sort()); });
test('a bout ends in time, stays in the ring, and health only goes down', () => {
  for (let i = 0; i < 7; i++) {
    const m = new Bout(list[i], list[i + 1], i); let was = [100, 100];
    while (!m.over) { m.step(); const now = m.fighters.map(f => f.health); assert.ok(now.every((h, k) => h <= was[k] && h >= 0)); was = now; for (const f of m.fighters) assert.ok(Math.abs(f.body.x[PELVIS]) < RING + 0.6); }
    assert.ok(m.over <= BOUT + 0.1);
  }
});
test('the same bout always ends the same, on the screen and in the background', () => {
  for (let i = 0; i < 4; i++) { const r = bout(list[i], list[7 - i], 5), m = new Bout(list[i], list[7 - i], 5); while (!m.over) m.step(); assert.equal(m.fighters[0].health - m.fighters[1].health, r.a.lead); assert.equal(r.a.lead + r.b.lead, 0); }
});
test('a punch hurts, a guard softens it', () => {
  const hurt = answer => { let sum = 0; for (let i = 0; i < 6; i++) { const m = new Bout(list[i], list[i], 1), [f, o] = m.fighters, hand = a => ({ next: () => a, eager: () => false }); f.human = hand('cross'); o.human = hand(answer); for (let k = 0; k < 13; k++) { f.body.x[k] += 0.6; o.body.x[k] -= 0.6; } while (m.time < 5) m.step(); sum += o.taken; } return sum; };
  const open = hurt('wait'), guarded = hurt('block');
  assert.ok(open > 20, String(open)); assert.ok(guarded < open * 0.8, `${guarded} / ${open}`);
});
test('everyone fights once in each round and never with themselves', () => {
  const p = pairs(32, random(1)); assert.equal(p.length, 64);
  for (let r = 0; r < 4; r++) assert.equal(new Set(p.slice(16 * r, 16 * r + 16).flatMap(([a, b]) => [a, b])).size, 32);
});
