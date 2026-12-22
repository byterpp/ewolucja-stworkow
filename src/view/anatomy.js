// From bone lengths to a human shape: rounded parts melt into one surface, separately for the body and, finer, for the head.
// Every vertex gets up to three bones, and four "cut" numbers that say how deep it is inside the shirt, shorts, shoes and hair.
import { ARM, CHEST, FOOT, HAND, HEAD, PELVIS, SHIN, THIGH, build } from '../sim/person.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** At rest the arms are held away from the body, or hands and thighs would grow together. The drawing brings them back. */
export const SPREAD = { upper: 0.07, fore: 0.15 };
const near = (p, x, y, z) => {
  const dx = p[3] - p[0], dy = p[4] - p[1], dz = p[5] - p[2], l = dx * dx + dy * dy + dz * dz || 1, px = x - p[0], py = y - p[1], pz = z - p[2], t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / l));
  const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - p[6] - (p[7] - p[6]) * t;
};

function fieldOf(parts, H, soft, reach, carve = []) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of parts) for (let i = 0; i < 3; i++) { const r = Math.max(p[6], p[7]) + reach + H; lo[i] = Math.min(lo[i], p[i] - r, p[i + 3] - r); hi[i] = Math.max(hi[i], p[i] + r, p[i + 3] + r); }
  const [nx, ny, nz] = lo.map((l, i) => Math.ceil((hi[i] - l) / H) + 1), value = new Float32Array(nx * ny * nz);
  for (const p of parts) {
    const R = Math.max(p[6], p[7]) + reach, span = (i, n) => [Math.max(0, Math.floor((Math.min(p[i], p[i + 3]) - R - lo[i]) / H)), Math.min(n - 1, Math.ceil((Math.max(p[i], p[i + 3]) + R - lo[i]) / H))];
    const [x0, x1] = span(0, nx), [y0, y1] = span(1, ny), [z0, z1] = span(2, nz);
    for (let k = z0; k <= z1; k++) for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const d = near(p, lo[0] + i * H, lo[1] + j * H, lo[2] + k * H); if (d < reach) value[i + nx * (j + ny * k)] += Math.exp(-soft * d); }
  }
  for (let i = 0; i < value.length; i++) value[i] = value[i] > 0 ? -Math.log(value[i]) / soft : reach;
  for (const p of carve) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const d = -near(p, lo[0] + i * H, lo[1] + j * H, lo[2] + k * H), o = i + nx * (j + ny * k), h = clamp(0.5 + (d - value[o]) * soft / 5, 0, 1);
    if (h > 0) value[o] = mix(value[o], d, h) + h * (1 - h) * 2.5 / soft;
  }
  const at = (x, y, z) => {
    const u = clamp((x - lo[0]) / H, 0, nx - 1.001), v = clamp((y - lo[1]) / H, 0, ny - 1.001), w = clamp((z - lo[2]) / H, 0, nz - 1.001), i = u | 0, j = v | 0, k = w | 0, o = i + nx * (j + ny * k), a = u - i, b = v - j, c = w - k, s = nx * ny;
    return mix(mix(mix(value[o], value[o + 1], a), mix(value[o + nx], value[o + nx + 1], a), b), mix(mix(value[o + s], value[o + s + 1], a), mix(value[o + s + nx], value[o + s + nx + 1], a), b), c);
  };
  const e = H * 0.6, slope = (x, y, z) => unit([at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)]);
  return { value, at, slope, lo, nx, ny, nz, H };
}
/** Surface nets: one vertex in every cell the surface passes through, one quad across every edge it cuts. */
function surface({ value, lo, nx, ny, nz, H }) {
  const cell = new Int32Array(nx * ny * nz).fill(-1), points = [], faces = [], sx = nx, sz = nx * ny;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + sx * j + sz * k;
    let mask = 0;
    for (let c = 0; c < 8; c++) if (value[o + (c & 1) + (c & 2 ? sx : 0) + (c & 4 ? sz : 0)] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      const b = a | bit;
      if (b === a || (mask >> a & 1) === (mask >> b & 1)) continue;
      const va = value[o + (a & 1) + (a & 2 ? sx : 0) + (a & 4 ? sz : 0)], vb = value[o + (b & 1) + (b & 2 ? sx : 0) + (b & 4 ? sz : 0)], t = va / (va - vb);
      x += (a & 1) + (bit === 1 ? t : 0); y += (a >> 1 & 1) + (bit === 2 ? t : 0); z += (a >> 2) + (bit === 4 ? t : 0); n++;
    }
    cell[o] = points.length / 3;
    points.push(lo[0] + (i + x / n) * H, lo[1] + (j + y / n) * H, lo[2] + (k + z / n) * H);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + sx * j + sz * k, inside = value[o] < 0;
    for (const [d, u, v] of [[1, sx, sz], [sx, sz, 1], [sz, 1, sx]]) {
      if (inside === value[o + d] < 0) continue;
      const a = cell[o - u - v], b = cell[o - v], c = cell[o], e = cell[o - u];
      if (inside) faces.push(a, b, c, a, c, e); else faces.push(a, c, b, a, e, c);
    }
  }
  return { points, faces };
}

export const BODY = 0, FACE = 1, EYE = 2;
const NEXT = { [PELVIS]: [CHEST, ...THIGH], [CHEST]: [PELVIS, HEAD, ...ARM], [HEAD]: [CHEST] };
for (let k = 0; k < 2; k++) Object.assign(NEXT, { [ARM[k]]: [CHEST, HAND[k]], [HAND[k]]: [ARM[k]], [THIGH[k]]: [PELVIS, SHIN[k]], [SHIN[k]]: [THIGH[k], FOOT[k]], [FOOT[k]]: [SHIN[k]] });

/** → { count, position, normal, bones (3 and a free place), weights, cuts (shirt, shorts, shoes, hair), face (place on the head or in the eye, kind), index } */
export function shape(genome, look) {
  const { size: m, hip, tall } = build(genome), s = m.tall, b = Math.sqrt(m.bulk) * s, waist = hip + m.pelvis, neck = waist + m.chest, shoulder = waist + m.shoulder, body = [], add = (bone, a, c, ra, rc = ra) => body.push([...a, ...c, ra, rc, bone]);
  const both = f => { for (let k = 0; k < 2; k++) f(k, k ? -1 : 1); }, knee = m.ankle + m.shin, elbow = shoulder - m.upper, wrist = elbow - m.fore;
  add(PELVIS, [0, hip + 0.055 * s, -0.06 * b], [0, hip + 0.055 * s, 0.06 * b], 0.104 * b); add(CHEST, [0.005, waist + 0.03 * s, -0.048 * b], [0.005, waist + 0.03 * s, 0.048 * b], 0.094 * b);
  add(CHEST, [0, waist + 0.15 * s, -0.066 * b], [0, waist + 0.15 * s, 0.066 * b], 0.102 * b); add(CHEST, [-0.01, waist + 0.27 * s, -0.09 * b], [-0.01, waist + 0.27 * s, 0.09 * b], 0.096 * b);
  add(CHEST, [-0.012, neck - 0.05 * s, 0], [0.012 * s, neck + 0.09 * s, 0], 0.062 * b, 0.053 * b);
  both((k, z) => {
    add(PELVIS, [-0.05 * s, hip + 0.015 * s, z * 0.062 * b], [-0.045 * s, hip + 0.05 * s, z * 0.062 * b], 0.076 * b);
    add(CHEST, [0.052 * b, waist + 0.245 * s, z * 0.06 * b], [0.04 * b, waist + 0.27 * s, z * 0.1 * b], 0.05 * b); add(CHEST, [-0.05 * b, waist + 0.25 * s, z * 0.08 * b], [-0.03 * b, waist + 0.12 * s, z * 0.075 * b], 0.055 * b, 0.05 * b);
    add(CHEST, [-0.012, neck + 0.005 * s, z * 0.03 * s], [-0.005, shoulder + 0.022 * s, z * 0.14 * b], 0.042 * b, 0.042 * b);
    const S = [0, shoulder, z * 0.178 * b], E = [0, elbow, z * (0.178 * b + (0.05 + SPREAD.upper) * s)], W = [0.012 * s, wrist, z * (0.178 * b + (0.066 + SPREAD.upper + SPREAD.fore) * s)];
    add(ARM[k], [0, shoulder - 0.012 * s, S[2] + z * 0.008], [0, shoulder - 0.05 * s, S[2] + z * 0.014], 0.056 * b, 0.05 * b); add(ARM[k], S, E, 0.045 * b, 0.034 * b); add(ARM[k], [0.014 * b, mix(shoulder, elbow, 0.45), mix(S[2], E[2], 0.45)], [0.01 * b, mix(shoulder, elbow, 0.7), mix(S[2], E[2], 0.7)], 0.036 * b, 0.03 * b);
    add(HAND[k], E, W, 0.034 * b, 0.0235 * s); add(HAND[k], [0.004, mix(elbow, wrist, 0.18), mix(E[2], W[2], 0.18)], [0.004, mix(elbow, wrist, 0.42), mix(E[2], W[2], 0.42)], 0.037 * b, 0.031 * b);
    if (look.box) {
      add(HAND[k], [0.012 * s, wrist + 0.045 * s, W[2]], [0.012 * s, wrist - 0.01 * s, W[2]], 0.043 * s); add(HAND[k], [0.018 * s, wrist - 0.045 * s, W[2]], [0.03 * s, wrist - 0.082 * s, W[2]], 0.062 * s, 0.056 * s); add(HAND[k], [0.052 * s, wrist - 0.025 * s, W[2] - z * 0.035 * s], [0.066 * s, wrist - 0.062 * s, W[2] - z * 0.03 * s], 0.022 * s);
    } else {
      add(HAND[k], [0.012 * s, wrist - 0.012 * s, W[2]], [0.014 * s, wrist - 0.05 * s, W[2]], 0.025 * s, 0.03 * s); add(HAND[k], [0.022 * s, wrist - 0.066 * s, W[2] - z * 0.004], [0.036 * s, wrist - 0.058 * s, W[2] - z * 0.014], 0.024 * s, 0.021 * s); add(HAND[k], [0.03 * s, wrist - 0.022 * s, W[2] - z * 0.012], [0.05 * s, wrist - 0.052 * s, W[2] - z * 0.018], 0.0125 * s);
    }
    const H = [0, hip, z * 0.088 * b], K = [0.004, knee, z * 0.094 * b], A = [0, m.ankle, z * 0.096 * b];
    add(THIGH[k], H, K, 0.078 * b, 0.05 * b); add(THIGH[k], [0.02 * b, mix(hip, knee, 0.3), H[2] + z * 0.006], [0.018 * b, mix(hip, knee, 0.75), K[2]], 0.063 * b, 0.045 * b); add(THIGH[k], [0.014, knee + 0.01, K[2]], [0.014, knee - 0.012, K[2]], 0.046 * b);
    add(THIGH[k], [0, hip - 0.02 * s, H[2] + z * 0.004], [0, mix(hip, knee, 0.42), H[2] + z * 0.012], 0.092 * b, 0.092 * b);  // the leg of the shorts
    add(SHIN[k], K, A, 0.044 * b, 0.03 * s); add(SHIN[k], [-0.022 * b, mix(knee, m.ankle, 0.18), K[2]], [-0.016 * b, mix(knee, m.ankle, 0.46), A[2]], 0.043 * b, 0.034 * b);
    const f = m.foot, x = q => q * s * f;
    add(FOOT[k], [-0.01 * s, m.ankle + 0.012 * s, A[2]], [x(-0.022), 0.045 * s, A[2]], 0.037 * s, 0.038 * s); add(FOOT[k], [x(-0.03), 0.034 * s, A[2]], [x(0.085), 0.032 * s, A[2] + z * 0.004], 0.036 * s, 0.037 * s); add(FOOT[k], [x(0.005), 0.062 * s, A[2]], [x(0.1), 0.034 * s, A[2] + z * 0.004], 0.032 * s, 0.03 * s); add(FOOT[k], [x(0.09), 0.029 * s, A[2] + z * 0.004], [x(0.146), 0.026 * s, A[2] + z * 0.002], 0.034 * s, 0.026 * s);
  });

  // the head in centimetre-fine detail, around its own middle
  const R = m.skull / 0.11, hx = 0.012, hy = neck + m.neck, head = [], put = (a, c, ra, rc = ra) => head.push([hx + a[0] * R, hy + a[1] * R, a[2] * R, hx + c[0] * R, hy + c[1] * R, c[2] * R, ra * R, rc * R, HEAD]), { style } = look;
  put([-0.022, 0.028, 0], [-0.012, 0.032, 0], 0.079); put([-0.034, 0.012, -0.012], [-0.034, 0.012, 0.012], 0.066); put([0.022, 0.03, -0.018], [0.022, 0.03, 0.018], 0.054);
  put([0.012, -0.028, -0.014], [0.012, -0.028, 0.014], 0.048); put([0.018, -0.052, 0], [0.056, -0.083, 0], 0.041, 0.026); put([0.062, -0.09, -0.006], [0.062, -0.09, 0.006], 0.0165);
  put([0.063, 0.017, -0.03], [0.063, 0.017, 0.03], 0.0135); put([0.075, 0.012, 0], [0.098, -0.026, 0], 0.0062, 0.0098);
  put([0.074, -0.0525, -0.014], [0.074, -0.0525, 0.014], 0.0105); put([0.073, -0.064, -0.011], [0.073, -0.064, 0.011], 0.0105);
  put([-0.012, -0.04, 0], [-0.02, -0.12, 0], 0.052, 0.0535 * Math.min(1.15, b / s / R));
  for (const z of [-1, 1]) {
    put([0.05, -0.018, z * 0.034], [0.034, -0.03, z * 0.046], 0.0225); put([0.03, -0.045, z * 0.034], [-0.005, -0.02, z * 0.053], 0.02); put([0.09, -0.031, z * 0.0085], [0.084, -0.031, z * 0.0095], 0.0068);
    put([-0.012, 0.014, z * 0.076], [-0.006, -0.012, z * 0.073], 0.0095, 0.0075); put([-0.018, 0.016, z * 0.079], [-0.02, 0.0, z * 0.079], 0.0068);
  }
  const carve = [-1, 1].map(z => { const p = [0.083, 0.0, z * 0.0305]; return [hx + p[0] * R, hy + p[1] * R, p[2] * R, hx + p[0] * R, hy + p[1] * R, p[2] * R, 0.0165 * R, 0.0165 * R]; });
  const cap = t => { put([-0.026, 0.036, -0.008], [-0.026, 0.036, 0.008], 0.081 + t); put([0.012, 0.052, -0.012], [0.012, 0.052, 0.012], 0.051 + t); put([-0.05, 0.0, -0.012], [-0.05, 0.0, 0.012], 0.054 + t); };
  if (style === 'short') cap(0.004);
  if (style === 'curly') { cap(0.014); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - i / 25 * 1.15, r = Math.sqrt(Math.max(0, 1 - y * y)), p = [-0.026 + 0.09 * r * Math.cos(a), 0.034 + 0.092 * y, 0.09 * r * Math.sin(a)]; if (p[0] > 0.045 && p[1] < 0.075) continue; put(p, p, 0.024); } }
  if (style === 'tail') { cap(0.006); put([-0.098, 0.05, 0], [-0.128, 0.035, 0], 0.017, 0.024); put([-0.128, 0.035, 0], [-0.142, -0.09, 0], 0.024, 0.01); }
  if (style === 'bun') { cap(0.005); put([-0.085, 0.092, 0], [-0.09, 0.094, 0], 0.032); }
  if (style === 'bob') { cap(0.012); for (const z of [-1, 1]) { put([-0.03, 0.02, z * 0.076], [-0.025, -0.07, z * 0.07], 0.024, 0.02); put([-0.075, 0.01, z * 0.035], [-0.072, -0.085, z * 0.04], 0.034, 0.024); } }
  if (style === 'crest') for (let i = 0; i < 8; i++) { const a = 0.55 + i * 0.3; put([-0.02 + 0.08 * Math.cos(a), 0.03 + 0.082 * Math.sin(a), 0], [-0.02 + 0.118 * Math.cos(a), 0.03 + 0.12 * Math.sin(a), 0], 0.012, 0.008); }

  const out = { position: [], normal: [], bones: [], weights: [], cuts: [], face: [], index: [] };
  const mesh = (parts, H, soft, reach, kind, cutsOf, carving) => {
    const field = fieldOf(parts, H, soft, reach, carving), { points, faces } = surface(field), first = out.position.length / 3;
    for (let i = 0; i < points.length; i += 3) {
      let [x, y, z] = [points[i], points[i + 1], points[i + 2]];
      const n = field.slope(x, y, z), pull = new Float64Array(13);
      if (kind === BODY) { for (const p of parts) pull[p[8]] += Math.exp(-30 * near(p, x, y, z)); y = Math.max(0.002, y); } else { pull[HEAD] = 1; pull[CHEST] = Math.exp((hy - 0.085 * R - y) * 55); }
      const top = pull.indexOf(Math.max(...pull)), list = [top, ...NEXT[top]].sort((p, q) => pull[q] - pull[p]).slice(0, 3), sum = list.reduce((t, k) => t + pull[k], 0);
      while (list.length < 3) list.push(top);
      out.position.push(x, y, z); out.normal.push(...n); out.bones.push(...list, 0); out.weights.push(...list.map((k, j) => list.indexOf(k) === j ? pull[k] / sum : 0));
      out.cuts.push(...cutsOf(x, y, z, top)); out.face.push((x - hx) / R, (y - hy) / R, z / R, kind);
    }
    for (const f of faces) out.index.push(first + f);
  };
  const sleeve = look.sleeve ? 0.17 * s : -1;
  mesh(body, 0.0175 * s, 62, 0.07, BODY, (x, y, z, top) => {
    const arm = top === ARM[0] || top === ARM[1] || top === HAND[0] || top === HAND[1], a = Math.abs(z);
    const collar = neck - 0.012 * s - y + 0.35 * Math.max(0, a - 0.055 * s) - (x > 0 ? 0.03 * s : 0), hole = look.sleeve ? 1 : 0.15 * b - a + 0.35 * Math.max(0, shoulder - 0.12 * s - y);
    const shirt = arm ? (look.sleeve ? y - (shoulder - sleeve) : hole) : Math.min(collar, hole, y - waist + 0.02 * s);
    const shorts = arm ? Math.min(-0.1, waist - y) : Math.min(waist - 0.012 * s - y, y - mix(hip, knee, 0.45));
    return [shirt, shorts, m.ankle * 0.92 - y, !look.box ? -0.1 : arm ? wrist + 0.055 * s - y : Math.min(-0.1, wrist - y)];
  });
  const line = (x, y) => y - (x > 0.045 ? 0.062 - (x - 0.045) * 0.4 : x > 0.008 ? mix(0.0, 0.062, (x - 0.008) / 0.037) : x > -0.028 ? 0.0 + 0.02 * Math.sin((x + 0.028) / 0.036 * Math.PI) : -0.058);
  mesh(head, 0.0074 * R, 170 / R, 0.022, FACE, (x, y, z) => {
    const X = (x - hx) / R, Y = (y - hy) / R, Z = z / R;
    if (style === 'bald') return [-0.1, -0.1, -0.1, -0.1];
    if (style === 'crest') return [-0.1, -0.1, -0.1, Math.min(line(X, Y), 0.014 - Math.abs(Z))];
    const long = style === 'tail' && X < -0.094 || style === 'bob' && X < 0.004 && Y > -0.112 && Math.hypot(X + 0.02, Z) > 0.062 ? 0.03 : -1;
    return [-0.1, -0.1, -0.1, Math.max(line(X, Y) - (Math.abs(Z) > 0.071 && X > -0.03 && X < 0.008 && Y < 0.03 ? 0.04 : 0), long)];
  }, carve);
  for (const z of [-1, 1]) {
    const c = [hx + 0.0655 * R, hy + 0.0005 * R, z * 0.0305 * R], to = unit([1, -0.02, z * 0.16]), side = unit(cross([0, 1, 0], to)), up = cross(to, side), U = 16, V = 9, first = out.position.length / 3;
    for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) {
      const a = v / V * Math.PI * 0.62, t = u / U * 2 * Math.PI, d = [Math.sin(a) * Math.cos(t), Math.sin(a) * Math.sin(t), Math.cos(a)], w = [0, 1, 2].map(i => side[i] * d[0] + up[i] * d[1] + to[i] * d[2]);
      out.position.push(...w.map((q, i) => c[i] + q * 0.0142 * R)); out.normal.push(...w); out.bones.push(HEAD, HEAD, HEAD, 0); out.weights.push(1, 0, 0); out.cuts.push(-0.1, -0.1, -0.1, -0.1); out.face.push(...d, EYE);
      if (u < U && v < V) { const o = first + v * (U + 1) + u; out.index.push(o, o + U + 1, o + 1, o + 1, o + U + 1, o + U + 2); }
    }
  }
  return { count: out.position.length / 3, tall, ...Object.fromEntries(Object.entries(out).map(([k, v]) => [k, k === 'bones' || k === 'index' ? new Uint32Array(v) : new Float32Array(v)])) };
}
