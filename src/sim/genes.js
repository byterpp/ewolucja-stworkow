// A person is a list of numbers from 0 to 1. The tables below say what each of them means.
const joint = (name, off, a1, a2) => [[`${name}Off`, ...off], [`${name}A`, 0, a1], [`${name}P`, 0, 1, 'turn'], [`${name}B`, 0, a2], [`${name}Q`, 0, 1, 'turn']];
export const BODY = [['tall', 0.88, 1.12], ['legs', 0.9, 1.12], ['arms', 0.9, 1.14], ['bulk', 0.75, 1.35], ['head', 0.92, 1.12], ['foot', 0.85, 1.25]];
export const WALK = [
  ['pace', 0.55, 2.1], ['lean', -0.35, 0.1], ['reset', 0, 1],
  ...joint('hip', [-0.2, 0.7], 0.9, 0.3), ...joint('knee', [-1.1, 0], 1.0, 0.5), ...joint('ankle', [-0.3, 0.3], 0.5, 0.3),
  ['armA', 0, 0.9], ['armP', 0, 1, 'turn'], ['elbow', 0.1, 1.7], ['waistOff', -0.3, 0.15], ['waistA', 0, 0.2], ['waistP', 0, 1, 'turn'],
  ['keepLean', -1, 2.5], ['keepTurn', -0.2, 0.5], ['footPlace', -0.5, 1.8], ['footSpeed', -0.3, 0.7], ['anklePush', -1, 1.5], ['ankleTurn', -0.2, 0.4],
];
export const ACTIONS = ['wait', 'near', 'back', 'jab', 'cross', 'upper', 'kick', 'low', 'block', 'duck'];
// what a fighter sees: how far the other one is (4 steps) and what the other one is doing (busy hitting, open, on the ground or shaken)
export const FAR = 4, SEEN = 3;
export const FIGHT = [
  ['crouch', 0, 0.6], ['wide', 0.15, 0.5], ['guard', 0.5, 2.2], ['guardUp', 0.1, 1.2], ['lean', -0.3, 0.12], ['quick', 0.75, 1.3], ['power', 0.7, 1.25], ['range', 0.8, 1.2], ['calm', 0, 1],
  ['jabUp', -0.35, 0.45], ['crossUp', -0.35, 0.45], ['kickUp', -0.4, 0.5],
  ...Array.from({ length: FAR * SEEN * ACTIONS.length }, (_, i) => [`do${i}`, 0, 1]),
];
export const TABLE = { body: BODY, walk: WALK, fight: FIGHT };
export const PARTS = ['body', 'walk', 'fight'];

const wrap = v => v - Math.floor(v), clamp = v => Math.min(1, Math.max(0, v)), STEPS = 4095;
const snap = v => Math.round(v * STEPS) / STEPS;  // the same steps as in a link: a person from a link moves exactly like the original
export const read = (table, list) => Object.fromEntries(table.map(([name, from, to], i) => [name, from + (to - from) * list[i]]));

export function randomGenome(rnd) {
  const g = {};
  for (const p of PARTS) g[p] = TABLE[p].map(() => snap(p === 'body' ? clamp(0.5 + 0.17 * rnd.normal()) : rnd()));
  return g;
}
export const copy = g => ({ body: [...g.body], walk: [...g.walk], fight: [...g.fight] });

/** Only what the discipline needs changes: a runner's child does not lose what it knows about boxing. */
export function mutate(parent, rnd, kind) {
  const g = copy(parent), size = rnd.pick([0.02, 0.05, 0.05, 0.12]), often = rnd.pick([0.06, 0.15, 0.35]);
  for (const p of ['body', kind]) TABLE[p].forEach(([, , , turn], i) => {
    if (rnd() > (p === 'body' ? often * 0.5 : often)) return;
    const v = rnd() < 0.03 ? rnd() : g[p][i] + size * rnd.normal();
    g[p][i] = snap(turn ? wrap(v) : clamp(v));
  });
  return g;
}
export function cross(a, b, rnd, kind) {
  const g = copy(a), blend = rnd() < 0.5;
  for (const p of ['body', kind]) for (let i = 0; i < g[p].length; i++) {
    if (blend && !TABLE[p][i][3]) g[p][i] = snap((a[p][i] + b[p][i]) / 2); else if (rnd() < 0.5) g[p][i] = b[p][i];
  }
  return g;
}
export function difference(a, b, kind) {
  let sum = 0;
  TABLE[kind].forEach(([, , , turn], i) => { const d = Math.abs(a[kind][i] - b[kind][i]); sum += turn ? Math.min(d, 1 - d) * 2 : d; });
  return sum / TABLE[kind].length;
}

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LENGTH = 2 * PARTS.reduce((n, p) => n + TABLE[p].length, 0);
export const encode = g => PARTS.flatMap(p => g[p]).map(v => { const n = Math.round(v * STEPS); return ABC[n >> 6] + ABC[n & 63]; }).join('');
export function decode(text) {
  const s = String(text ?? '');
  if (s.length !== LENGTH || [...s].some(c => !ABC.includes(c))) return null;
  const g = {};
  let at = 0;
  for (const p of PARTS) g[p] = TABLE[p].map(() => (ABC.indexOf(s[at++]) * 64 + ABC.indexOf(s[at++])) / STEPS);
  return g;
}
