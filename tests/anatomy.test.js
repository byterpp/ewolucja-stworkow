import test from 'node:test';
import assert from 'node:assert/strict';
import { random } from '../src/sim/random.js';
import { randomGenome } from '../src/sim/genes.js';
import { COUNT, build } from '../src/sim/person.js';
import { BODY, EYE, FACE, shape } from '../src/view/anatomy.js';
import { STYLES, lookOf } from '../src/look.js';

const rnd = random(5), people = STYLES.map((style, i) => { const genome = randomGenome(rnd); return { genome, skin: shape(genome, { ...lookOf(i + 1, i + 1, i % 2 === 0), style }) }; });
test('every hairstyle and body gives a closed skin of real numbers', () => {
  for (const { skin } of people) {
    for (const k of ['position', 'normal', 'weights', 'cuts', 'face']) assert.ok(skin[k].every(Number.isFinite), k);
    assert.ok(skin.index.every(i => i < skin.count) && skin.bones.every(b => b < COUNT));
    const edges = new Map();  // of the body and of the head: each edge has a face on both sides
    for (let i = 0; i < skin.index.length; i += 3) {
      const t = [skin.index[i], skin.index[i + 1], skin.index[i + 2]];
      if (skin.face[4 * t[0] + 3] === EYE) continue;
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) edges.set(`${a}>${b}`, (edges.get(`${a}>${b}`) || 0) + 1);
    }
    for (const [e, n] of edges) { const [a, b] = e.split('>'); assert.equal(edges.get(`${b}>${a}`), n); }
  }
});
test('weights add up to one and the drawing is as tall as the skeleton', () => {
  for (const { genome, skin } of people) {
    let top = 0; const kinds = new Set();
    for (let i = 0; i < skin.count; i++) { const w = skin.weights[3 * i] + skin.weights[3 * i + 1] + skin.weights[3 * i + 2]; assert.ok(Math.abs(w - 1) < 1e-4); kinds.add(skin.face[4 * i + 3]); if (skin.cuts[4 * i + 3] < 0) top = Math.max(top, skin.position[3 * i + 1]); }
    assert.deepEqual([...kinds].sort(), [BODY, FACE, EYE]); assert.ok(Math.abs(top - build(genome).tall) < 0.12, `${top} / ${build(genome).tall}`);
  }
});
