// The brain of a runner: a rhythm for every joint, corrected by the sense of balance. Nothing holds the runner up.
import { WALK, read } from './genes.js';
import { ANKLE, CHEST, DT, ELBOW, FOOT, HEAD, HIP, KNEE, NECK, PELVIS, SHOULDER, WAIST, build, centre, place, pose, step } from './person.js';

export const REST = 0.6, RACE = 14;  // seconds: ready, then the whole race
const TURN = 2 * Math.PI, THINK = 4;

export class Runner {
  constructor(genome, world) { this.world = world; this.body = build(genome); this.g = read(WALK, genome.walk); this.c = [0, 0, 0, 0]; this.restart(); }
  restart() {
    const { world, body } = this, ground = world.flat ? 0 : world.height(0);
    this.steps = 0; this.phase = 0; this.score = 0; this.fell = 0; this.time = 0; this.was = [1, 1];
    place(body, 0, ground); this.think(0); pose(body, body.target, 0, ground);
    this.at = centre(body, this.c); this.from = this.at[0];
    return this;
  }
  get done() { return this.steps >= (REST + RACE) / DT; }
  think(go) {
    const { body: p, g, was } = this, t = p.target, c = centre(p, this.c);
    const lean = -(0.6 * p.a[CHEST] + 0.4 * p.a[PELVIS]) + g.lean, turn = -(0.6 * p.va[CHEST] + 0.4 * p.va[PELVIS]);  // leaning forward is positive
    if (go) this.phase += g.pace * THINK * DT;
    for (let k = 0; k < 2; k++) {
      const down = p.touch[k] > 0.5 ? 1 : 0;
      if (down && !was[k]) { const now = this.phase + k / 2, off = now - Math.round(now); if (Math.abs(off) < 0.3) this.phase -= g.reset * off; }  // a foot strike sets the rhythm
      was[k] = down;
    }
    const wave = (name, k) => { const q = TURN * (this.phase + k / 2); return g[`${name}Off`] + go * (g[`${name}A`] * Math.sin(q + TURN * g[`${name}P`]) + g[`${name}B`] * Math.sin(2 * q + TURN * g[`${name}Q`])); };
    for (let k = 0; k < 2; k++) {
      const swing = Math.sin(TURN * (this.phase + k / 2)) < 0, d = c[0] - p.x[FOOT[k]];
      const other = c[0] - p.x[FOOT[1 - k]];
      t[HIP[k]] = wave('hip', k) + (swing ? g.footPlace * other + g.footSpeed * c[2] * 0.3 : g.keepLean * lean + g.keepTurn * turn);
      t[KNEE[k]] = Math.min(-0.02, wave('knee', k));
      t[ANKLE[k]] = wave('ankle', k) + (swing ? 0 : -g.anklePush * d - g.ankleTurn * c[2] * 0.3) ;
      const arm = go * g.armA * Math.sin(TURN * (this.phase + (1 - k) / 2 + g.armP));
      t[SHOULDER[k]] = arm; t[ELBOW[k]] = g.elbow + 0.3 * arm;
    }
    t[WAIST] = g.waistOff + go * g.waistA * Math.sin(2 * TURN * (this.phase + g.waistP)); t[NECK] = Math.max(-0.4, Math.min(0.4, -0.8 * p.a[CHEST]));
  }
  step() {
    const { body, world } = this;
    if (this.steps % THINK === 0) this.fell ? body.force.fill(0.06) : this.think(this.steps * DT > REST ? Math.min(1, (this.steps * DT - REST) / 0.3) : 0);
    step(body, world); this.steps++;
    if (this.steps % 8) return;
    const c = centre(body, this.at);
    if (this.fell) return;
    if (!(Math.abs(c[0]) < 1e3 && Math.abs(c[1]) < 1e2)) { this.fell = this.steps; return; }
    this.score = body.x[PELVIS]; this.time = this.steps * DT;
    const ground = world.flat ? 0 : world.height(body.x[PELVIS]);
    if (body.y[PELVIS] - ground < 0.58 * body.hip || body.y[HEAD] - (world.flat ? 0 : world.height(body.x[HEAD])) < 0.62 * body.tall) this.fell = this.steps;
  }
}
/** The race without pictures: metres, and the mark evolution looks at (metres, a little for staying up, less for wasted effort). */
export function race(genome, world) {
  const r = new Runner(genome, world);
  while (!r.done && !r.fell) r.step();
  return { score: r.score, mark: r.score + 0.25 * Math.min(4, r.time) - 0.4 * r.body.work / DT / DT / r.body.kg / 9.8 / 10 };
}
