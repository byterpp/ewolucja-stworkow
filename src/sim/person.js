// A person seen from the side: thirteen stiff parts joined at twelve joints, moved only by the torque of the joints.
// Extended position based dynamics with many tiny steps: stable, and the same run every time.
import { BODY, read } from './genes.js';

export const DT = 1 / 480;
export const PELVIS = 0, CHEST = 1, HEAD = 2, ARM = [3, 5], HAND = [4, 6], THIGH = [7, 10], SHIN = [8, 11], FOOT = [9, 12], COUNT = 13;
export const WAIST = 0, NECK = 1, SHOULDER = [2, 4], ELBOW = [3, 5], HIP = [6, 9], KNEE = [7, 10], ANKLE = [8, 11], JOINTS = 12;
//                 waist        neck        shoulder    elbow       hip          knee        ankle
const STIFF =     [1100,        130,        150,        95,         800,         650,        420];
const DAMP =      [70,          7,          7,          3.5,        42,          26,         14];
const STRONG =    [260,         45,         85,         62,         230,         240,        170];
const RANGE =     [[-0.9, 0.35], [-0.6, 0.6], [-1.1, 2.9], [0, 2.5], [-0.55, 2.1], [-2.4, 0], [-0.8, 0.5]];
const TYPE = [0, 1, 2, 3, 2, 3, 4, 5, 6, 4, 5, 6];

/** Lengths in metres from the genes; the drawing uses them too. */
export function measure(genome) {
  const b = read(BODY, genome.body), s = b.tall;
  return { ...b, ankle: 0.08 * s, shin: 0.42 * s * b.legs, thigh: 0.43 * s * b.legs, pelvis: 0.14 * s, chest: 0.4 * s, shoulder: 0.335 * s, neck: 0.17 * s, skull: 0.11 * s * b.head, upper: 0.29 * s * b.arms, fore: 0.25 * s * b.arms, hand: 0.09 * s, heel: 0.07 * s * b.foot, toe: 0.18 * s * b.foot };
}

export function build(genome) {
  const m = measure(genome), kg = m.bulk * m.tall ** 2, n = COUNT, hip = m.ankle + m.shin + m.thigh, waist = hip + m.pelvis, neck = waist + m.chest;
  const p = { genome, size: m, tall: neck + m.neck + m.skull, hip, side: 1, x: new Float64Array(n), y: new Float64Array(n), a: new Float64Array(n), px: new Float64Array(n), py: new Float64Array(n), pa: new Float64Array(n),
    vx: new Float64Array(n), vy: new Float64Array(n), va: new Float64Array(n), w: new Float64Array(n), i: new Float64Array(n), rest: [], joints: [], points: [], target: new Float64Array(JOINTS), force: new Float64Array(JOINTS).fill(1), touch: new Float64Array(2), work: 0, strong: Math.sqrt(kg), kg: 0 };
  const part = (x, y, mass, long, thick) => { const k = p.rest.length; p.rest.push([x, y]); p.w[k] = 1 / (mass * kg); p.i[k] = 1 / (mass * kg * (long * long + thick * thick) / 12); p.kg += mass * kg; };
  part(0, hip + 0.05 * m.tall, 12, 0.24, 0.24); part(0.005, waist + m.chest * 0.55, 22, 0.44, 0.24); part(0.012, neck + m.neck, 5, 0.26, 0.2);
  for (let k = 0; k < 2; k++) { part(0, waist + m.shoulder - m.upper / 2, 2.2, m.upper, 0.12); part(0, waist + m.shoulder - m.upper - (m.fore + m.hand) / 2, 1.8, m.fore + m.hand, 0.1); }
  for (let k = 0; k < 2; k++) { part(0, hip - m.thigh / 2, 8, m.thigh, 0.16); part(0, m.ankle + m.shin * 0.55, 3.6, m.shin, 0.12); part((m.toe - m.heel) * 0.4, m.ankle * 0.45, 1.3, m.toe + m.heel, 0.1); }
  const link = (a, b, x, y) => p.joints.push({ a, b, ax: x - p.rest[a][0], ay: y - p.rest[a][1], bx: x - p.rest[b][0], by: y - p.rest[b][1], type: TYPE[p.joints.length] });
  link(PELVIS, CHEST, 0, waist); link(CHEST, HEAD, 0, neck);
  for (let k = 0; k < 2; k++) { link(CHEST, ARM[k], 0, waist + m.shoulder); link(ARM[k], HAND[k], 0, waist + m.shoulder - m.upper); }
  for (let k = 0; k < 2; k++) { link(PELVIS, THIGH[k], 0, hip); link(THIGH[k], SHIN[k], 0, m.ankle + m.shin); link(SHIN[k], FOOT[k], 0, m.ankle); }
  const point = (b, x, y, r) => p.points.push({ b, x: x - p.rest[b][0], y: y - p.rest[b][1], r });
  for (let k = 0; k < 2; k++) { point(FOOT[k], -m.heel, 0, 0); point(FOOT[k], m.toe, 0, 0); }  // the first four are the soles
  for (let k = 0; k < 2; k++) { point(SHIN[k], 0.02, m.ankle + m.shin, 0.055); point(ARM[k], 0, waist + m.shoulder - m.upper, 0.045); point(HAND[k], 0, waist + m.shoulder - m.upper - m.fore - m.hand * 0.6, 0.05); }
  point(PELVIS, -0.03, hip, 0.12); point(CHEST, 0, waist + m.chest * 0.75, 0.12); point(HEAD, 0.01, neck + m.neck, m.skull);
  return place(p);
}

/** Standing straight at x, looking right (side 1) or left (side -1). */
export function place(p, x = 0, ground = 0, side = 1) {
  p.side = side; p.time = 0; p.work = 0;
  for (let k = 0; k < COUNT; k++) { p.x[k] = x + side * p.rest[k][0]; p.y[k] = ground + p.rest[k][1]; p.a[k] = 0; p.vx[k] = p.vy[k] = p.va[k] = 0; }
  p.target.fill(0); p.force.fill(1); p.touch.fill(0);
  return p;
}
/** Takes the pose at once (before the start): the feet stay on the ground. */
export function pose(p, target, x = 0, ground = 0) {
  p.target.set(target);
  p.x[PELVIS] = x; p.y[PELVIS] = 0; p.a[PELVIS] = 0;
  for (let j = 0; j < JOINTS; j++) {
    const { a, b, ax, ay, bx, by } = p.joints[j], s = p.side, t = p.a[a] + s * target[j], ca = Math.cos(p.a[a]), sa = Math.sin(p.a[a]), cb = Math.cos(t), sb = Math.sin(t);
    p.a[b] = t; p.x[b] = p.x[a] + ca * ax * s - sa * ay - (cb * bx * s - sb * by); p.y[b] = p.y[a] + sa * ax * s + ca * ay - (sb * bx * s + cb * by);
  }
  let low = 1e9;
  for (let k = 0; k < 4; k++) low = Math.min(low, where(p, p.points[k])[1]);
  for (let k = 0; k < COUNT; k++) p.y[k] += ground - low;
  return p;
}
export function where(p, { b, x, y }) { const c = Math.cos(p.a[b]), s = Math.sin(p.a[b]), lx = x * p.side; return [p.x[b] + c * lx - s * y, p.y[b] + s * lx + c * y]; }

export function begin(p, gravity) {
  const { x, y, a, px, py, pa, vx, vy, va } = p;
  for (let k = 0; k < COUNT; k++) {
    vy[k] -= gravity * DT;
    px[k] = x[k]; py[k] = y[k]; pa[k] = a[k];
    x[k] += vx[k] * DT; y[k] += vy[k] * DT; a[k] += va[k] * DT;
  }
}
export function solve(p, world) {
  const { x, y, a, px, py, pa, w, i, side, target, force, joints } = p;
  for (let j = 0; j < JOINTS; j++) {  // muscles: springs towards the wanted angle, never stronger than a person is
    const { a: A, b: B, type } = joints[j], wa = i[A], wb = i[B], sum = wa + wb, k = STIFF[type] * force[j] + 1, soft = 1 / (k * DT * DT), drag = DAMP[type] * (0.15 + 0.85 * Math.min(1, force[j])) / (k * DT);
    const rel = a[B] - a[A], moved = rel - (pa[B] - pa[A]), most = STRONG[type] * p.strong * Math.min(2.4, force[j]) * DT * DT + 1e-9;
    let l = (-(rel - side * target[j]) - drag * moved) / ((1 + drag) * sum + soft);
    if (l > most) l = most; else if (l < -most) l = -most;
    p.work += Math.abs(l * moved);
    a[A] -= wa * l; a[B] += wb * l;
    const r = side * (a[B] - a[A]), [from, to] = RANGE[type], over = r < from ? r - from : r > to ? r - to : 0;
    if (over) { const c = side * over / sum * 0.6; a[A] += wa * c; a[B] -= wb * c; }
  }
  for (let j = JOINTS - 1; j >= 0; j--) {
    const { a: A, b: B, ax, ay, bx, by } = joints[j], ca = Math.cos(a[A]), sa = Math.sin(a[A]), cb = Math.cos(a[B]), sb = Math.sin(a[B]);
    const rx = ca * ax * side - sa * ay, ry = sa * ax * side + ca * ay, qx = cb * bx * side - sb * by, qy = sb * bx * side + cb * by;
    const dx = x[B] + qx - x[A] - rx, dy = y[B] + qy - y[A] - ry, m = w[A] + w[B], ia = i[A], ib = i[B];
    const k11 = m + ia * ry * ry + ib * qy * qy, k12 = -ia * rx * ry - ib * qx * qy, k22 = m + ia * rx * rx + ib * qx * qx, det = k11 * k22 - k12 * k12;
    const lx = (k22 * dx - k12 * dy) / det, ly = (k11 * dy - k12 * dx) / det;
    x[A] += w[A] * lx; y[A] += w[A] * ly; a[A] += ia * (rx * ly - ry * lx);
    x[B] -= w[B] * lx; y[B] -= w[B] * ly; a[B] -= ib * (qx * ly - qy * lx);
  }
  p.touch[0] *= 0.9; p.touch[1] *= 0.9;
  const { flat, height, grip } = world, points = p.points;
  for (let n = 0; n < points.length; n++) {
    const { b, x: bx, y: by, r } = points[n];
    if (y[b] > 1.2 && flat) continue;
    const c = Math.cos(a[b]), s = Math.sin(a[b]), rx = c * bx * side - s * by, ry = s * bx * side + c * by, gx = x[b] + rx, gy = y[b] + ry - r;
    let ground = 0, nx = 0, ny = 1;
    if (!flat) { ground = height(gx); if (gy < ground) { const t = (height(gx + 0.01) - height(gx - 0.01)) / 0.02, l = Math.sqrt(1 + t * t); nx = -t / l; ny = 1 / l; } }
    const deep = (ground - gy) * ny;
    if (deep <= 0) continue;
    if (n < 4) p.touch[n >> 1] = 1;
    const ox = rx - nx * r, oy = ry - ny * r, cn = ox * ny - oy * nx, ln = deep / (w[b] + i[b] * cn * cn);
    x[b] += nx * ln * w[b]; y[b] += ny * ln * w[b]; a[b] += i[b] * cn * ln;
    const c0 = Math.cos(pa[b]), s0 = Math.sin(pa[b]), c1 = Math.cos(a[b]), s1 = Math.sin(a[b]);  // friction holds the point where it was
    const mx = x[b] + c1 * bx * side - s1 * by - (px[b] + c0 * bx * side - s0 * by), my = y[b] + s1 * bx * side + c1 * by - (py[b] + s0 * bx * side + c0 * by);
    const tx = ny, ty = -nx, slip = mx * tx + my * ty, ct = ox * ty - oy * tx, wt = w[b] + i[b] * ct * ct, most = (n < 4 ? grip : grip * 0.6) * ln;
    let lt = -slip / wt;
    if (lt > most) lt = most; else if (lt < -most) lt = -most;
    x[b] += tx * lt * w[b]; y[b] += ty * lt * w[b]; a[b] += i[b] * ct * lt;
  }
}
export function finish(p) {
  const { x, y, a, px, py, pa, vx, vy, va } = p;
  for (let k = 0; k < COUNT; k++) { vx[k] = (x[k] - px[k]) / DT; vy[k] = (y[k] - py[k]) / DT; va[k] = (a[k] - pa[k]) / DT * 0.9995; }
  p.time += DT;
}
export function step(p, world) { begin(p, world.gravity); solve(p, world); finish(p); }
/** Centre of mass and its speed: [x, y, vx, vy]. */
export function centre(p, out = [0, 0, 0, 0]) {
  let m = 0; out[0] = out[1] = out[2] = out[3] = 0;
  for (let k = 0; k < COUNT; k++) { const q = 1 / p.w[k]; m += q; out[0] += q * p.x[k]; out[1] += q * p.y[k]; out[2] += q * p.vx[k]; out[3] += q * p.vy[k]; }
  for (let k = 0; k < 4; k++) out[k] /= m;
  return out;
}
