// Two people in a ring. Punches and kicks are real movements of the same bodies: a hit counts by how fast it lands.
// Unlike runners, fighters get help with balance (a push upright), because standing is not what this contest is about.
import { ACTIONS, FAR, FIGHT, SEEN, read } from './genes.js';
import { random } from './random.js';
import { ANKLE, ARM, CHEST, COUNT, DT, ELBOW, FOOT, HAND, HEAD, HIP, KNEE, NECK, PELVIS, SHIN, SHOULDER, THIGH, WAIST, begin, build, centre, finish, place, pose, solve, where } from './person.js';

export const BOUT = 30, RING = 2.7, FLOOR = { gravity: 9.8, grip: 1, flat: true, height: () => 0 };
const SLIDE = { ...FLOOR, grip: 0.3 };  // feet that shuffle do not stick to the floor
const THINK = 4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
//               length, when the blow is on its way, limb, breath it costs, how much it hurts
export const MOVES = {
  wait: { long: 0.18 }, near: { long: 0.3, go: 1.5 }, back: { long: 0.3, go: -1.5 }, block: { long: 0.45 }, duck: { long: 0.45 },
  jab: { long: 0.4, hit: [0.05, 0.24], limb: 'hand', side: 0, cost: 6, hurt: 0.8 }, cross: { long: 0.58, hit: [0.12, 0.36], limb: 'hand', side: 1, cost: 11, hurt: 1.25 }, upper: { long: 0.62, hit: [0.16, 0.42], limb: 'hand', side: 1, cost: 13, hurt: 1.45 },
  kick: { long: 0.9, hit: [0.24, 0.58], limb: 'foot', side: 1, cost: 20, hurt: 1.5 }, low: { long: 0.66, hit: [0.14, 0.4], limb: 'foot', side: 1, cost: 12, hurt: 0.9 },
};

export class Fighter {
  constructor(genome, side) { this.body = build(genome); this.g = read(FIGHT, genome.fight); this.genome = genome; this.home = side; this.human = null; this.restart(); }
  restart() {
    Object.assign(this, { health: 100, breath: 100, steady: 1, downs: 0, down: 0, out: false, action: 'wait', t: 0, landed: false, dealt: 0, taken: 0, hits: 0, thrown: 0, walk: 0, flash: 0, idle: 0 });
    place(this.body, -this.home * 0.95, 0, this.home); this.stance(); pose(this.body, this.body.target, -this.home * 0.95, 0);
    this.c = centre(this.body);
  }
  stance(low = 0) {
    const { body: { target: t }, g } = this, c = clamp(g.crouch + low, 0, 1.3), w = g.wide;
    t[WAIST] = g.lean - 0.45 * low; t[NECK] = -0.5 * t[WAIST];
    t[HIP[0]] = w + 0.75 * c; t[KNEE[0]] = -0.15 - 1.25 * c; t[HIP[1]] = -w * 0.75 + 0.55 * c; t[KNEE[1]] = -0.2 - 1.1 * c;
    for (let k = 0; k < 2; k++) t[ANKLE[k]] = -t[HIP[k]] - t[KNEE[k]];
    t[SHOULDER[0]] = 0.35 + g.guardUp * 0.75; t[SHOULDER[1]] = 0.2 + g.guardUp * 0.75; t[ELBOW[0]] = g.guard; t[ELBOW[1]] = Math.min(2.4, g.guard + 0.25);
  }
  choose(other, rnd) {
    if (this.human) { const a = this.human.next(); return MOVES[a] ? a : 'wait'; }
    if (other.down || other.out) return Math.abs(other.c[0] - this.c[0]) < 1.5 ? 'back' : 'wait';
    const d = Math.abs(other.c[0] - this.c[0]) / this.g.range, far = d < 0.62 ? 0 : d < 0.88 ? 1 : d < 1.25 ? 2 : 3, seen = other.steady < 0.45 ? 2 : MOVES[other.action].hit ? 1 : 0;
    const from = (far * SEEN + seen) * ACTIONS.length, want = ACTIONS.map((_, i) => this.g[`do${from + i}`] ** 5);
    let r = rnd() * want.reduce((a, b) => a + b, 1e-9);
    for (let i = 0; i < want.length; i++) if ((r -= want[i]) <= 0) return ACTIONS[i];
    return 'wait';
  }
  think(other, rnd) {
    const { body: p, g } = this, t = p.target, f = p.force, dt = THINK * DT;
    centre(p, this.c); this.flash = Math.max(0, this.flash - dt * 4);
    if (this.out) { f.fill(0.03); return; }
    if (this.down) {  // on the ground, then up again
      this.down += dt;
      this.stance(0.5 * (1 - ease((this.down - 1.7) / 1.1)));
      f.fill(this.down < 1.5 ? 0.04 : 0.04 + 1.1 * ease((this.down - 1.5) / 0.9)); this.steady = 0;
      if (this.down > 2.9) { this.down = 0; this.steady = 0.8; this.action = 'wait'; this.t = 0; }
      return;
    }
    this.breath = Math.min(100, this.breath + dt * 13); this.steady = Math.min(1, this.steady + dt * 0.42);
    this.t += dt * g.quick;
    let m = MOVES[this.action];
    if (this.t >= m.long + (m.hit ? 0.04 + 0.22 * (this.human ? 0 : g.calm) : 0) || (this.human && !m.hit && this.human.eager(this.action))) {
      this.action = this.choose(other, rnd); this.t = 0; this.landed = false; m = MOVES[this.action];
      if (m.cost) { if (this.breath < m.cost) { this.action = 'wait'; m = MOVES.wait; } else { this.breath -= m.cost; this.thrown++; } }
      this.idle = m.hit ? 0 : this.idle + 1;
    }
    const { t: s, action: a } = this, force = g.power * (0.6 + 0.4 * this.breath / 100);
    this.stance(a === 'duck' ? 0.75 * Math.sin(Math.PI * clamp(s / m.long, 0, 1)) ** 0.5 : 0); f.fill(1);
    const bounce = Math.sin(p.time * 9 + this.home) * 0.05; t[KNEE[0]] -= bounce; t[KNEE[1]] -= bounce;
    const out = (from, top, end) => s < top ? ease((s - from) / (top - from)) : 1 - ease((s - top) / (end - top));
    if (a === 'jab') { const e = out(0, 0.13, m.long); t[SHOULDER[0]] += e * (1.5 + g.jabUp - t[SHOULDER[0]]); t[ELBOW[0]] *= 1 - 0.97 * e; t[WAIST] -= 0.12 * e; f[SHOULDER[0]] = f[ELBOW[0]] = 1.1 + 1.2 * force; }
    if (a === 'cross') { const e = out(0.08, 0.24, m.long); t[SHOULDER[1]] += e * (1.55 + g.crossUp - t[SHOULDER[1]]); t[ELBOW[1]] *= 1 - 0.97 * e; t[WAIST] -= 0.28 * e; t[HIP[1]] -= 0.25 * e; f[SHOULDER[1]] = f[ELBOW[1]] = f[WAIST] = 1.1 + 1.2 * force; }
    if (a === 'upper') { const e = out(0.14, 0.32, m.long), d = ease(s / 0.13) * (1 - e); t[SHOULDER[1]] += -0.7 * d + e * 1.5; t[ELBOW[1]] = 1.25 + 0.4 * e; t[KNEE[0]] -= 0.5 * d; t[KNEE[1]] -= 0.5 * d; t[HIP[0]] += 0.25 * d; t[HIP[1]] += 0.25 * d; t[WAIST] += 0.15 * e - 0.15 * d; f[SHOULDER[1]] = 1.1 + 1.2 * force; }
    if (a === 'kick' || a === 'low') {
      const high = a === 'kick', up = high ? 0.24 : 0.14, top = high ? 0.44 : 0.3, lift = ease(s / up) * (1 - ease((s - top - 0.1) / (m.long - top - 0.1))), e = ease((s - up) / (top - up)) * (1 - ease((s - top - 0.05) / 0.2));
      t[HIP[1]] += lift * ((high ? 1.55 + g.kickUp : 0.85 + 0.3 * g.kickUp) - t[HIP[1]]); t[KNEE[1]] = t[KNEE[1]] * (1 - lift) - lift * (high ? 1.9 : 1.3) * (1 - 0.95 * e); t[ANKLE[1]] = t[ANKLE[1]] * (1 - lift) + 0.3 * lift; t[WAIST] += (high ? 0.32 : 0.12) * lift; f[HIP[1]] = f[KNEE[1]] = 1.1 + 1.2 * force;
    }
    if (a === 'block') for (let k = 0; k < 2; k++) { t[SHOULDER[k]] = 1.15; t[ELBOW[k]] = 2.35; }
    const edge = this.body.x[PELVIS] * p.side * Math.sign(m.go || 0) > RING - 0.25;  // no walking into the ropes
    this.walk = m.go && !edge ? m.go * (0.8 + 0.4 * g.quick) : 0;
    if (this.walk) { const q = 2 * Math.PI * p.time * 3.1; for (let k = 0; k < 2; k++) { const u = Math.max(0, Math.sin(q + k * Math.PI)); t[HIP[k]] += 0.32 * u; t[KNEE[k]] -= 0.62 * u; t[ANKLE[k]] += 0.3 * u; } }
  }
  /** The help: a push upright, and a steady pace when stepping. It fades when the fighter is shaken. */
  help() {
    if (this.out || (this.down && this.down < 1.5)) return;
    const { body: p } = this, up = this.down ? ease((this.down - 1.5) / 0.6) : 0.25 + 0.75 * this.steady, one = MOVES[this.action].limb === 'foot' ? 2.2 : 1, most = 420 * up * one * p.strong;
    for (const [k, lean] of [[PELVIS, 0], [CHEST, p.side * p.target[WAIST]]]) p.va[k] += clamp((lean - p.a[k]) * 900 - p.va[k] * 75, -most, most) * p.i[k] * DT * 0.5;
    p.vx[PELVIS] += clamp((this.walk * p.side - p.vx[PELVIS]) * 420, -520, 520) * p.w[PELVIS] * DT * up * (this.walk || one > 1 ? 1 : 0.45);
    const lost = (p.x[FOOT[0]] + p.x[FOOT[1]]) / 2 - p.x[PELVIS];  // hips stay above the feet
    if (one === 1) p.vx[PELVIS] += clamp(lost * 2600, -420, 420) * up * p.w[PELVIS] * DT;
    if (one > 1 || this.walk) p.vy[PELVIS] += clamp((p.hip * 0.93 - p.y[PELVIS]) * 2200 - p.vy[PELVIS] * 160, 0, 500) * up * p.w[PELVIS] * DT;  // one leg has to carry everything
    if (this.down) { const rise = clamp((p.hip * 0.95 - p.y[PELVIS]) * 2600 - p.vy[PELVIS] * 330 + p.kg * 8, 0, 2100) * up; p.vy[PELVIS] += rise * 0.6 * p.w[PELVIS] * DT; p.vy[CHEST] += rise * 0.4 * p.w[CHEST] * DT; }
  }
}

// where a blow can land; the last four only for kicks
const TARGETS = [[HEAD, 0, 0], [CHEST, 0, 0.12], [CHEST, 0, -0.1], [PELVIS, 0, 0], [THIGH[0], 0, 0], [THIGH[0], 0, -0.16], [SHIN[0], 0, 0.1], [THIGH[1], 0, -0.1]], WIDE = [0, 0.14, 0.13, 0.14, 0.085, 0.075, 0.065, 0.08];
export class Bout {
  constructor(a, b, seed = 1) { this.fighters = [new Fighter(a, 1), new Fighter(b, -1)]; this.seed = seed; this.restart(); }
  restart() { this.rnd = random(this.seed * 7907 + 13); this.steps = 0; this.over = 0; this.winner = null; this.events = []; for (const f of this.fighters) f.restart(); return this; }
  get time() { return this.steps * DT; }
  step() {
    const [a, b] = this.fighters;
    if (this.steps % THINK === 0) for (const [f, o] of [[a, b], [b, a]]) f.think(o, this.rnd);
    a.help(); b.help();
    for (const f of this.fighters) { begin(f.body, 9.8); solve(f.body, f.walk ? SLIDE : FLOOR); }
    this.apart(); this.strike(a, b); this.strike(b, a);
    for (const f of this.fighters) finish(f.body);
    this.steps++;
    if (this.steps % 8 === 0) this.judge();
  }
  apart() {
    const [a, b] = this.fighters.map(f => f.body), lying = this.fighters.some(f => f.down || f.out);
    if (!lying) for (const k of [PELVIS, CHEST]) { const close = 0.33 - (b.x[k] - a.x[k]); if (close > 0) { a.x[k] -= close * 0.25; b.x[k] += close * 0.25; } }
    for (const p of [a, b]) for (const k of [PELVIS, CHEST, HEAD]) { const over = Math.abs(p.x[k]) - RING, s = Math.sign(p.x[k]); if (over > 0) for (let n = 0; n < COUNT; n++) p.x[n] -= s * over * 0.008; }  // ropes
  }
  strike(f, o) {
    const p = f.body, q = o.body, m = MOVES[f.action];
    if (o.out || o.down || f.down || f.out || Math.abs(p.x[PELVIS] - q.x[PELVIS]) > 1.9) return;
    for (let k = 0; k < 2; k++) for (const limb of ['hand', 'foot']) {
      const part = limb === 'hand' ? HAND[k] : FOOT[k], spot = limb === 'hand' ? p.points[4 + 3 * k + 2] : p.points[2 * k + 1], live = m.hit && m.limb === limb && m.side === k && f.t >= m.hit[0] && f.t <= m.hit[1];
      if (limb === 'foot' && !live) continue;
      const [x, y] = where(p, spot), r = limb === 'hand' ? 0.075 : 0.06;
      let hit = null;
      for (let j = 0; j < 2 && !hit; j++) {  // forearms stop blows
        const c = Math.cos(q.a[HAND[j]]), s = Math.sin(q.a[HAND[j]]), l = 0.15, u = clamp((x - q.x[HAND[j]]) * -s + (y - q.y[HAND[j]]) * c, -l, l), dx = x - (q.x[HAND[j]] - s * u), dy = y - (q.y[HAND[j]] + c * u), d = Math.hypot(dx, dy);
        if (d < r + 0.045 && live) hit = { part: HAND[j], dx, dy, d, deep: r + 0.045 - d, arm: true };
      }
      for (let j = 0; j < (limb === 'foot' ? TARGETS.length : 4) && !hit; j++) {
        const [b, bx, by] = TARGETS[j], [tx, ty] = where(q, { b, x: bx, y: by }), wide = j ? WIDE[j] : q.size.skull + 0.01, dx = x - tx, dy = y - ty, d = Math.hypot(dx, dy);
        if (d < r + wide) hit = { part: b, dx, dy, d, deep: r + wide - d };
      }
      if (!hit) continue;
      const nx = hit.dx / (hit.d || 1), ny = hit.dy / (hit.d || 1), wp = p.w[part], wq = q.w[hit.part], push = hit.deep / (wp + wq) * 0.7;
      const speed = -((p.vx[part] - q.vx[hit.part]) * nx + (p.vy[part] - q.vy[hit.part]) * ny);
      p.x[part] += nx * push * wp; p.y[part] += ny * push * wp; q.x[hit.part] -= nx * push * wq; q.y[hit.part] -= ny * push * wq;
      if (!live || f.landed || speed < 1.5) continue;
      f.landed = true;
      const fierce = Math.min(16, speed) * m.hurt * f.g.power * (0.55 + 0.45 * f.breath / 100) * Math.sqrt(p.kg / 40), guard = hit.arm ? (o.action === 'block' ? 0.08 : 0.3) : 1, head = hit.part === HEAD ? 1.55 : 1, open = MOVES[o.action].hit && !o.landed ? 1.25 : 1;
      const pain = Math.min(36, 1.25 * fierce * guard * head * open);
      o.health = Math.max(0, o.health - pain); o.taken += pain; f.dealt += pain; f.hits++; o.flash = 1; o.steady = Math.max(0, o.steady - pain / 30);
      const shove = 0.34 * pain, body = hit.part === HAND[0] || hit.part === HAND[1] ? CHEST : hit.part;  // the shove carries on through the body
      q.px[body] += nx * shove * q.w[body] * DT * 3; q.py[body] += ny * shove * q.w[body] * DT * 1.5; q.px[CHEST] += nx * shove * q.w[CHEST] * DT * 4;
      this.events.push({ at: this.time, x: x - nx * r, y: y - ny * r, pain, block: guard < 1, head: head > 1, by: f.home });
      if (o.steady <= 0.02 || o.health <= 0) this.fall(o, f);
    }
  }
  fall(o, f) {
    if (o.down || o.out) return;
    o.down = 0.001; o.downs++; o.action = 'wait'; o.t = 0; f.downsMade = (f.downsMade || 0) + 1;
    this.events.push({ at: this.time, down: true, x: o.c[0], y: 0.2, by: f.home, pain: 0 });
    if (o.health <= 0 || o.downs >= 3) o.out = true;
  }
  judge() {
    const [a, b] = this.fighters;
    if (this.over) return;
    for (const [f, o] of [[a, b], [b, a]]) {
      if (!Number.isFinite(f.c[0]) || Math.abs(f.c[1]) > 20) f.out = true;
      if (!f.down && !f.out && f.body.y[PELVIS] < 0.5 * f.body.hip) { f.health = Math.max(1, f.health - 6); f.taken += 6; this.fall(f, o); }  // fell on their own
    }
    if (a.out || b.out || this.time >= BOUT) { this.over = this.time; this.winner = a.out && b.out ? null : a.out ? b : b.out ? a : Math.abs(a.health - b.health) < 0.5 ? null : a.health > b.health ? a : b; }
  }
}
/** The bout without pictures: for both, how it went. */
export function bout(a, b, seed) {
  const m = new Bout(a, b, seed);
  while (!m.over) m.step();
  const [f, o] = m.fighters, say = (x, y) => ({ lead: x.health - y.health, win: m.winner === x ? 1 : 0, mark: (x.dealt - x.taken) / 50 + (m.winner === x ? 1 : 0) + (y.out ? 0.6 * (1.5 - m.over / BOUT) : 0) - 0.12 * x.downs + 0.01 * Math.min(20, x.hits), dealt: x.dealt, hits: x.hits, thrown: x.thrown, downs: x.downs });
  return { a: say(f, o), b: say(o, f), time: m.over, ko: f.out || o.out };
}
