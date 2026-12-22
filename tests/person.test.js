import test from 'node:test';
import assert from 'node:assert/strict';
import { random } from '../src/sim/random.js';
import { WORLDS } from '../src/sim/world.js';
import { mutate, randomGenome } from '../src/sim/genes.js';
import { CHEST, DT, JOINTS, KNEE, PELVIS, build, centre, place, step } from '../src/sim/person.js';
import { Runner, race } from '../src/sim/walk.js';

const people = (n, seed) => { const rnd = random(seed); return Array.from({ length: n }, () => randomGenome(rnd)); };
const gap = (p, j) => { const { a, b, ax, ay, bx, by } = p.joints[j], at = (k, x, y) => { const c = Math.cos(p.a[k]), s = Math.sin(p.a[k]); return [p.x[k] + c * x * p.side - s * y, p.y[k] + s * x * p.side + c * y]; }, u = at(a, ax, ay), v = at(b, bx, by); return Math.hypot(u[0] - v[0], u[1] - v[1]); };

test('adults: weight and height are human', () => { for (const g of people(100, 1)) { const p = build(g); assert.ok(p.kg > 35 && p.kg < 130, String(p.kg)); assert.ok(p.tall > 1.4 && p.tall < 2.2, String(p.tall)); } });
test('free fall follows gravity', () => {
  const p = place(build(people(1, 2)[0]), 0, 40), y = centre(p)[1];
  for (let i = 0; i < 1 / DT; i++) step(p, WORLDS.stadion);
  assert.ok(Math.abs(y - centre(p)[1] - 4.9) < 0.06);
});
test('joints hold and knees never bend forward, even when everything goes wrong', () => {
  const gaps = [];
  for (const g of people(12, 3)) {
    const r = new Runner(g, WORLDS.stadion); let knee = 0;
    for (let i = 0; i < 5 / DT; i++) { r.step(); if (i % 24) continue; for (let j = 0; j < JOINTS; j++) gaps.push(gap(r.body, j)); for (const k of KNEE) { const { a, b } = r.body.joints[k]; knee = Math.max(knee, r.body.a[b] - r.body.a[a]); } }
    assert.ok(knee < 0.2, `knee ${knee}`);
  }
  gaps.sort((a, b) => a - b);  // millimetres most of the time, a few centimetres for a moment when somebody hits the ground
  assert.ok(gaps[Math.floor(gaps.length * 0.99)] < 0.008 && gaps.at(-1) < 0.06, `${gaps[Math.floor(gaps.length * 0.99)]} ${gaps.at(-1)}`);
});
test('nobody stands up by magic: without muscles a person ends on the ground', () => {
  const p = build(people(1, 4)[0]); p.force.fill(0); p.a[CHEST] = 0.05;
  for (let i = 0; i < 4 / DT; i++) step(p, WORLDS.stadion);
  assert.ok(p.y[PELVIS] < 0.4);
});
test('the race in the background and the race on the screen end the same', () => {
  const rnd = random(7);
  for (const world of Object.values(WORLDS)) for (let i = 0; i < 4; i++) {
    const g = mutate(randomGenome(rnd), rnd, 'walk'), r = new Runner(g, world), { score } = race(g, world);
    for (let k = 0; k < 2; k++) { while (!r.done) r.step(); assert.equal(r.score, score); r.restart(); }
  }
});
test('beginners fall over: walking on two legs is hard', () => { const far = people(80, 8).map(g => race(g, WORLDS.stadion).score); assert.ok(far.filter(s => s < 3).length > 72 && far.every(Number.isFinite)); });
