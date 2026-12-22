import './style.css';
import { WORLDS } from './sim/world.js';
import { decode, encode } from './sim/genes.js';
import { DT, PELVIS, HEAD, CHEST, measure, step } from './sim/person.js';
import { RACE, REST, Runner } from './sim/walk.js';
import { BOUT, Bout } from './sim/fight.js';
import { SCHOOLS, SIZE, dice, first, next } from './sim/evolution.js';
import { pairs, sparring } from './sim/league.js';
import { random } from './sim/random.js';
import { Pool } from './pool.js';
import { odds } from './odds.js';
import { names } from './names.js';
import { lookOf } from './look.js';
import { Stage } from './view/stage.js';
import { shapes } from './view/people.js';
import { LANES, laneZ } from './view/scenery.js';
import { sound } from './sound.js';
import { chart, metres, points } from './chart.js';

const $ = id => document.getElementById(id), KEY = 'ewolucja-na-dwoch-nogach', pool = new Pool(), stage = new Stage($('view')), beginners = sparring();
const store = { read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: play without saving */ } } };
const pause = ms => new Promise(r => setTimeout(r, ms)), comma = v => String(v).replace('.', ',');

const leagues = {};  // walk and fight, each: { kind, seed, world, generation, crowd, past, last, used }
let league = 'walk', coins = 100, stake = 10, show = null, chosen = null, speed = 1, paused = false, busy = false;
const evo = () => leagues[league], taker = e => names(() => ++e.last, name => e.used[name] = (e.used[name] || 0) + 1);
const line = chart($('chart'), p => { const genome = decode(p.code); if (genome && !busy) cut(() => playground({ genome, name: p.name, id: p.id, family: p.family, born: p.g, score: p.best })); });

// ---- evolution -------------------------------------------------------------------------------------------------
function save() {
  const pack = e => ({ seed: e.seed, world: e.world, generation: e.generation, last: e.last, used: e.used, past: e.past, crowd: e.crowd.map(c => [encode(c.genome), c.id, c.family, c.name, c.born, c.elite ? 1 : 0, c.parents.length, c.school]) });
  store.write({ coins, league, walk: pack(leagues.walk), fight: pack(leagues.fight) });
}
function load(kind, s) {
  if (!s || !WORLDS[s.world] || s.crowd?.length !== SIZE[kind] || !Array.isArray(s.past)) return fresh(kind);
  const crowd = s.crowd.map(([code, id, family, name, born, elite, parents, school], i) => ({ school: school ?? i % SCHOOLS[kind], genome: decode(code), id, family, name: String(name), born, elite: !!elite, parents: new Array(parents || 0).fill(0) }));
  if (crowd.some(c => !c.genome)) return fresh(kind);
  leagues[kind] = { kind, seed: s.seed, world: s.world, generation: s.generation, last: s.last, used: s.used || {}, past: s.past.filter(p => WORLDS[p.world]), crowd };
}
function fresh(kind, world = 'stadion') {
  const e = leagues[kind] = { kind, seed: Math.floor(Math.random() * 2 ** 31), world, generation: 1, last: 0, used: {}, past: [], crowd: [] };
  e.crowd = first(kind, dice(e.seed, 1), taker(e));
}
/** Everyone gets a score to show and a mark evolution looks at. */
async function score(e) {
  const { crowd, kind } = e;
  let best, typical;
  if (kind === 'walk') {
    (await pool.all(crowd.map(c => ({ race: c.genome, world: e.world })))).forEach((r, i) => Object.assign(crowd[i], r));
    const order = [...crowd].sort((a, b) => b.score - a.score);
    [best, typical] = [order[0], order[order.length >> 1].score];
  } else {
    const plan = pairs(crowd.length, dice(e.seed + 5, e.generation)), done = await pool.all(plan.map(([a, b, seed]) => ({ bout: [crowd[a].genome, crowd[b].genome], seed })));
    for (const c of crowd) Object.assign(c, { mark: 0, wins: 0, bouts: 0 });
    done.forEach((r, i) => [r.a, r.b].forEach((s, k) => { const c = crowd[plan[i][k]]; c.mark += s.mark; c.wins += s.win; c.bouts++; }));
    // progress is measured against the same eight beginners all the time
    const order = [...crowd].sort((a, b) => b.mark - a.mark), pair = [order[0], order[1], order[2], order[order.length >> 1]], tests = await pool.all(pair.flatMap(c => beginners.map((b, i) => ({ bout: [c.genome, b], seed: 100 + i }))));
    const lead = k => tests.slice(8 * k, 8 * k + 8).reduce((s, r) => s + r.a.lead, 0) / 8;
    const leads = pair.map((_, k) => lead(k)), top = leads.indexOf(Math.max(...leads.slice(0, 3)));
    best = pair[top]; best.score = leads[top]; typical = Math.min(leads[3], leads[top]);
  }
  e.past = e.past.filter(p => p.g !== e.generation);
  e.past.push({ g: e.generation, world: e.world, best: best.score, typical, name: best.name, id: best.id, family: best.family, code: encode(best.genome) });
  if (e === evo()) graph();
  save();
}
const graph = () => line.set(evo().past, league === 'walk' ? WORLDS : {}, league === 'walk' ? metres : points);
async function breed(e) { e.generation++; e.crowd = next(e.kind, e.crowd, dice(e.seed, e.generation), e.generation, taker(e)); await score(e); }
async function forward(n) {
  if (busy) return;
  const e = evo();
  setBusy(true); banner('');
  try { for (let i = 0; i < n; i++) { await breed(e); $('title').textContent = `Pokolenie ${e.generation}`; } } finally { setBusy(false); }
  await generation();
}
/** Bodies are ready before anyone comes to the start, so the picture never stops. */
async function dress(list, box) {
  const bare = list.filter(c => !shapes.has(c.genome)), done = await pool.all(bare.map(c => ({ shape: c.genome, look: lookOf(c.family, c.id, box) })));
  bare.forEach((c, i) => shapes.set(c.genome, done[i]));
}

// ---- what is on the scene ----------------------------------------------------------------------------------------
function title(text, about = '') { $('title').textContent = text; $('about').textContent = about; }
let hush;
function banner(text, ms = 0) { clearTimeout(hush); if (text) $('banner').textContent = text; $('banner').classList.toggle('on', !!text); if (ms) hush = setTimeout(() => $('banner').classList.remove('on'), ms); }
function setBusy(on) { busy = on; for (const id of ['skip', 'skip-more', 'ancestors', 'bet', 'solo', 'world', 'reset', 'back']) $(id).disabled = on; for (const b of $('leagues').children) b.disabled = on; }
let cuts = 0;
/** A change of scene goes through a short fade instead of a jump. */
async function cut(change) {
  const mine = ++cuts;
  $('fade').classList.add('on'); await pause(290);
  if (mine !== cuts) return;
  try { await change(); } finally { if (mine === cuts) { await pause(60); $('fade').classList.remove('on'); } }
}
function common(kind) {
  banner('');  // the result of the last scene, also when that one ended while generations were being skipped
  chosen = null; $('card').hidden = $('bets').hidden = true; $('pad').hidden = kind !== 'solo';
  const home = kind === 'evolution', box = league === 'fight';
  $('back').hidden = home;
  for (const id of ['skip', 'skip-more', 'ancestors', 'bet', 'reset']) $(id).hidden = !home;
  $('solo').hidden = !home || !box; $('ancestors').textContent = box ? 'Mistrz kontra przodek' : 'Wyścig przodków';
  $('world').closest('label').hidden = box || kind === 'bet' || kind === 'choice';
  for (const b of $('leagues').children) b.setAttribute('aria-pressed', b.dataset.league === league);
  $('board').hidden = show.type !== 'race' || kind === 'choice'; $('hud').hidden = show.type !== 'bout' || kind === 'choice'; $('chart').hidden = kind === 'solo';
}
/** entries: { genome, name, family, id, tag? }. Lane 0 is the closest to the camera. */
async function race(kind, entries, worldKey, { onEnd, tags = false } = {}) {
  const world = WORLDS[worldKey], shift = Math.floor((LANES - entries.length) / 2);
  await dress(entries, false);
  show = { type: kind === 'play' ? 'play' : 'race', kind, world, worldKey, onEnd, ended: false, wait: 0, clock: 0, top: 0, entries: entries.map((e, i) => {
    const runner = new Runner(e.genome, world);
    return { ...e, runner, body: runner.body, z: laneZ(i + shift), look: lookOf(e.family, e.id), out: () => runner.fell > 0 && runner.steps - runner.fell > 200 };
  }) };
  common(kind);
  stage.use('track', worldKey, world); stage.people.track.set(show.entries);
  $('world').value = worldKey; goal.set(2, 0.9 + world.height(0), stage.view.z); stage.jump(goal.x, goal.y);
  tagsFor(tags ? show.entries.map(e => e.tag || e.name) : []); lead = null; ranks();
}
async function fight(kind, a, b, { seed = Date.now() % 1e6, onEnd, human = null } = {}) {
  await dress([a, b], true);
  const bout = new Bout(a.genome, b.genome, seed);
  bout.fighters[0].human = human;
  show = { type: 'bout', kind, bout, onEnd, ended: false, wait: 0, slow: 0, seen: 0, clock: 0, worldKey: evo().world, entries: [a, b].map((e, i) => {
    const fighter = bout.fighters[i];
    return { ...e, fighter, body: fighter.body, z: 0, look: { ...lookOf(e.family, e.id, true), ...(i ? { glove: '#2458b8', shirt: '#2458b8', shorts: '#16264a', trim: '#f1eee4' } : { glove: '#c4231d', shirt: '#c4231d', shorts: '#241a1a', trim: '#f1eee4' }) }, out: () => fighter.out || (fighter.down > 0 && fighter.down < 1.6), flash: () => fighter.flash };
  }) };
  common(kind); stage.use('ring'); stage.people.ring.set(show.entries); goal.set(0, 0.98, 0); stage.jump(0, 0.98); tagsFor([]);
  document.querySelectorAll('#hud .side').forEach((s, i) => { s.querySelector('b').textContent = show.entries[i].name; });
  hud(); if (kind !== 'choice') sound.bell();
}
function tagsFor(list) {
  $('tags').replaceChildren(...list.map(t => Object.assign(document.createElement('span'), { textContent: t })));
  show.leadTag = null;
  if (!list.length && show.type === 'race') { show.leadTag = Object.assign(document.createElement('span'), { className: 'lead' }); $('tags').append(show.leadTag); }
}
function onward(e) {  // the next generation, unless somebody has gone elsewhere in the meantime
  const mine = show;
  return async () => { if (busy) return; setBusy(true); banner(''); try { await breed(e); } finally { setBusy(false); } if (mine === show) await generation(); };
}
const generation = () => cut(async () => {
  const e = evo();
  if (e.kind === 'walk') {
    // the ten best of eighty and six others, in drawn lanes
    const rnd = dice(e.seed + 99, e.generation), order = [...e.crowd].sort((a, b) => b.score - a.score), rest = order.slice(10), on = [...order.slice(0, 10), ...Array.from({ length: LANES - 10 }, () => rest.splice(rnd.int(rest.length), 1)[0])];
    for (let i = on.length - 1; i > 0; i--) { const j = rnd.int(i + 1); [on[i], on[j]] = [on[j], on[i]]; }
    title(`Pokolenie ${e.generation}`, e.generation === 1 ? 'Nikt ich nie nauczył chodzić. Na torze 16 z 80 osób.' : `${WORLDS[e.world].about}. Na torze 16 z 80 osób.`);
    await race('evolution', on, e.world, { onEnd: w => { banner(`${w.name}: ${metres(w.runner.score)}`); show.wait = 2.6; show.then = onward(e); } });
  } else {
    const order = [...e.crowd].sort((a, b) => b.mark - a.mark), [a, b] = order;
    title(`Pokolenie ${e.generation}`, `Finał: dwoje najlepszych z ${SIZE.fight}. ${a.wins} i ${b.wins} wygrane z ${a.bouts}.`);
    await fight('evolution', a, b, { seed: e.generation, onEnd: w => { banner(verdict(w)); show.wait = 3.4; show.then = onward(e); } });
  }
});
const verdict = w => { const m = show.bout; return !w ? 'Remis' : m.fighters.some(f => f.out) ? `Nokaut! ${w.name}` : `${w.name} na punkty`; };
const ancestors = () => cut(async () => {
  const { past, world, kind } = evo();
  if (kind === 'fight') {
    const now = past.at(-1), old = past[Math.floor(Math.random() * Math.max(1, past.length - 1) * 0.6)], one = (p, name) => ({ genome: decode(p.code), name, id: p.id, family: p.family, born: p.g });
    title('Mistrz kontra przodek', `Pokolenie ${now.g} i pokolenie ${old.g}`);
    return fight('ancestors', one(now, now.name), one(old, `${old.name}`), { onEnd: w => { banner(w ? `${verdict(w)}, pokolenie ${w.born}` : 'Remis'); } });
  }
  const n = Math.min(8, past.length), picks = [...new Set(Array.from({ length: n }, (_, i) => Math.round(i * (past.length - 1) / Math.max(1, n - 1))))].map(i => past[i]);
  title('Wyścig przodków', 'Mistrzowie dawnych pokoleń na jednym torze');
  await race('ancestors', picks.map(p => ({ genome: decode(p.code), name: p.name, id: p.id, family: p.family, born: p.g, tag: `pok. ${p.g}` })), world, { tags: true, onEnd: w => banner(`Wygrywa ${w.name} z pokolenia ${w.born}`) });
});
async function playground(c, world = evo().world) {
  title(c.name, 'Złap myszą i rzuć. Po upadku wstanie i spróbuje znowu.');
  await race('play', [{ ...c, runner: null, fighter: null }], world);
  pick(show.entries[0]);
}

// ---- betting with pretend coins -----------------------------------------------------------------------------------
async function choice() {
  if (busy) return;
  setBusy(true); banner('');
  let entries, world = null;
  try {
    const rnd = random(Date.now()), e = evo(), able = [...e.crowd].sort((a, b) => b.mark - a.mark).slice(0, e.kind === 'walk' ? 24 : 14), draw = n => Array.from({ length: n }, () => able.splice(rnd.int(able.length), 1)[0]);
    if (coins < 10) coins = 50;
    if (e.kind === 'walk') {
      const all = Object.keys(WORLDS), others = all.filter(w => w !== e.world); world = rnd.pick(others);
      const pack = draw(5), rows = await Promise.all(others.filter(w => w !== world).map(async w => (await pool.all(pack.map(c => ({ race: c.genome, world: w })))).map(r => r.score))), rates = odds([pack.map(c => c.score), ...rows]);
      entries = pack.map((c, i) => ({ ...c, odds: rates[i], note: `u siebie ${metres(c.score)}` }));
    } else {
      const pack = draw(2), tests = await pool.all(Array.from({ length: 14 }, (_, i) => ({ bout: pack.map(c => c.genome), seed: 5000 + i })));
      entries = pack.map((c, i) => { const won = tests.reduce((s, r) => s + r[i ? 'b' : 'a'].win, 0); return { ...c, odds: Math.max(1.1, Math.round(0.95 * 16 / (won + 1) * 10) / 10), note: `w tym pokoleniu ${c.wins} wygrane z ${c.bouts}` }; });
    }
  } finally { setBusy(false); }
  await cut(async () => {
    title('Zakłady', world ? `${WORLDS[world].name}: ${WORLDS[world].about.toLowerCase()}` : 'Jedna walka, dwa typy');
    if (world) await race('choice', entries, world); else await fight('choice', ...entries);
    $('bets').hidden = false;
    $('bet-about').textContent = world ? `Tor: ${WORLDS[world].name}. Uczyli się gdzie indziej (${WORLDS[evo().world].name}), więc wszystko się może zdarzyć. Żetony są na niby.` : 'Kursy pochodzą z walk próbnych. Żetony są na niby.';
    $('runners').replaceChildren(...entries.map(e => {
      const b = document.createElement('button'), text = document.createElement('span'), rate = document.createElement('b');
      text.append(e.name, Object.assign(document.createElement('small'), { textContent: `${height(e.genome)} cm, ${e.note}` })); rate.textContent = `× ${comma(e.odds)}`;
      b.append(portrait(e.genome, lookOf(e.family, e.id)), text, rate); b.onclick = () => gamble(entries, e, world);
      return b;
    }));
    stakes();
  });
}
function stakes() {
  if (stake > coins) stake = 10;
  $('wallet').textContent = `${coins} żetonów`;
  $('stakes').replaceChildren(...[10, 50, 100].map(v => { const b = Object.assign(document.createElement('button'), { textContent: v, disabled: v > coins, onclick: () => { stake = v; stakes(); } }); b.setAttribute('aria-pressed', v === stake); return b; }));
}
function gamble(entries, mine, world) {
  if (show.kind !== 'choice') return;
  const paid = Math.min(stake, coins), onEnd = w => {
    const won = w?.id === mine.id, prize = Math.round(paid * mine.odds);
    if (won) coins += prize; else if (!w) coins += paid;
    save(); banner(won ? `Trafione! Wygrywasz ${prize} żetonów` : w ? `Wygrywa ${w.name}. Tym razem pudło` : 'Remis. Stawka wraca'); show.wait = 3.8; show.then = choice;
  };
  show.kind = 'bet'; coins -= paid; save();
  cut(async () => {
    title('Zakłady', `Stawiasz ${paid} na: ${mine.name}`);
    if (world) await race('bet', entries.map(e => ({ ...e, tag: e === mine ? `${e.name} (Twój typ)` : e.name })), world, { tags: true, onEnd }); else await fight('bet', ...entries, { onEnd });
  });
}
const height = genome => { const m = measure(genome); return Math.round(100 * (m.ankle + m.shin + m.thigh + m.pelvis + m.chest + m.neck + m.skull)); };
/** A small figure for the list. */
function portrait(genome, look) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), m = measure(genome), tall = height(genome) / 100, Y = v => 1.98 - v, hip = m.ankle + m.shin + m.thigh, sh = hip + m.pelvis + m.shoulder, w = 0.13 * Math.sqrt(m.bulk);
  svg.setAttribute('viewBox', '-0.7 0 1.4 2'); svg.setAttribute('aria-hidden', 'true');
  const put = (name, at) => { const e = document.createElementNS(NS, name); for (const k in at) e.setAttribute(k, at[k]); svg.append(e); }, limb = (x1, y1, x2, y2, stroke, width) => put('line', { x1, y1: Y(y1), x2, y2: Y(y2), stroke, 'stroke-width': width, 'stroke-linecap': 'round' });
  for (const s of [-1, 1]) { limb(s * 0.1, hip, s * 0.15, 0.08, look.skin, w); limb(s * 0.1, hip, s * 0.13, hip - m.thigh * 0.5, look.shorts, w * 1.35); limb(s * 0.15, 0.05, s * 0.23, 0.05, look.shoes, 0.1); limb(s * 0.23, sh, s * 0.34, sh - m.upper - m.fore, look.skin, w * 0.75); }
  limb(0, hip + 0.1, 0, sh - 0.06, look.shirt, w * 3); put('circle', { cx: 0, cy: Y(tall - m.skull), r: m.skull * 1.12, fill: look.style === 'bald' ? look.skin : look.hair }); put('circle', { cx: 0, cy: Y(tall - m.skull * 1.3), r: m.skull * 0.88, fill: look.skin });
  return svg;
}

// ---- in the ring yourself --------------------------------------------------------------------------------------------
const KEYS = { arrowleft: 'back', arrowright: 'near', arrowup: 'block', arrowdown: 'duck', a: 'jab', s: 'cross', d: 'upper', z: 'low', x: 'kick' }, HOLD = ['back', 'near', 'block', 'duck'];
const hands = { held: new Set(), blow: null, until: 0,
  press(a) { if (HOLD.includes(a)) this.held.add(a); else { this.blow = a; this.until = performance.now() + 350; } }, release(a) { this.held.delete(a); },
  get want() { return this.blow && performance.now() < this.until ? this.blow : [...this.held].at(-1) || 'wait'; },
  next() { const a = this.want; if (a === this.blow) this.blow = null; return a; }, eager(now) { const a = this.want; return a !== now && (a !== 'wait' || HOLD.includes(now)); } };
const solo = () => cut(async () => {
  const e = evo(), best = [...e.crowd].sort((a, b) => b.mark - a.mark)[0], me = { genome: best.genome, name: 'Ty', id: best.id + 7, family: best.family + 5 };
  hands.held.clear(); hands.blow = null; title('Walczysz sam', `Przeciwnik: mistrz pokolenia ${e.generation}`);
  me.genome = structuredClone(best.genome); await fight('solo', me, best, { human: hands, onEnd: w => { banner(!w ? 'Remis' : w.name === 'Ty' ? 'Wygrywasz!' : `${best.name} wygrywa. Jeszcze raz?`); show.wait = 3.6; show.then = solo; } });
  banner('Do walki!', 1100);
});
function act(a, down, button) { if (show?.kind !== 'solo') return; down ? hands.press(a) : hands.release(a); button?.classList.toggle('held', down); }

// ---- panels ------------------------------------------------------------------------------------------------------------
function pick(entry) {
  chosen = entry; $('card').hidden = !entry;
  if (!entry) return;
  const m = measure(entry.genome), over = show.kind === 'play' || show.ended;
  $('card-name').textContent = entry.name;
  $('card-facts').textContent = [entry.born && `Pokolenie ${entry.born}`, `${height(entry.genome)} cm, ${Math.round(entry.body.kg)} kg`, `Nogi ${Math.round(100 * (m.shin + m.thigh))} cm, ręce ${Math.round(100 * (m.upper + m.fore + m.hand))} cm`,
    entry.runner && over && Number.isFinite(entry.score) && league === 'walk' && `Wynik biegu: ${metres(entry.score)}`, entry.fighter && `Trafione ciosy: ${entry.fighter.hits} z ${entry.fighter.thrown}`].filter(Boolean).join('\n');
  $('card-play').hidden = ['play', 'bet', 'choice', 'solo'].includes(show.kind);
}
const rows = Array.from({ length: 6 }, () => {
  const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('i'), name = document.createElement('span'), far = document.createElement('b');
  b.append(i, name, far); li.append(b); $('ranks').append(li); b.onclick = () => pick(chosen === li.entry ? null : li.entry);
  return Object.assign(li, { b, i, name, far });
});
const standing = () => [...show.entries].sort((a, b) => b.runner.score - a.runner.score);
let lead = null, rival = null, since = 0;
function ranks() {
  if (show.type !== 'race') return;
  const list = standing(), t = Math.max(0, show.entries[0].runner.steps * DT - REST), up = show.entries.filter(e => !e.runner.fell), first = list.find(e => !e.runner.fell) || null;
  // the lead changes hands only after a clear overtaking, so the mark does not flicker
  if (!lead || lead.runner.fell || !show.entries.includes(lead)) lead = first; else if (first !== lead && first) { if (rival !== first) { rival = first; since = show.clock; } else if (show.clock - since > 0.5 && first.runner.score > lead.runner.score + 0.15) lead = first; }
  $('clock').textContent = `${comma(t.toFixed(1))} s, na nogach ${up.length} z ${show.entries.length}`;
  rows.forEach((li, k) => {
    const e = list[k]; li.hidden = !e;
    if (!e) return;
    li.entry = e; li.i.style.background = `linear-gradient(135deg, ${e.look.shirt} 50%, ${e.look.trim} 50%)`; li.name.textContent = e.name; li.far.textContent = metres(e.runner.score);
    li.b.classList.toggle('on', e === chosen); li.b.classList.toggle('fell', !!e.runner.fell);
  });
}
function hud() {
  document.querySelectorAll('#hud .side').forEach((s, i) => {
    const f = show.bout.fighters[i], life = `scaleX(${f.health / 100})`;
    s.querySelector('.life').style.transform = s.querySelector('.lost').style.transform = life; s.querySelector('.breath i').style.transform = `scaleX(${f.breath / 100})`; s.querySelector('span').textContent = '●'.repeat(f.downs);
  });
  $('round').textContent = Math.max(0, Math.ceil(BOUT - show.bout.time));
}

// ---- throwing people around ------------------------------------------------------------------------------------------------
let held = null;
stage.onGrab = (hit, e) => { if (show?.type !== 'play' || !hit) return false; held = { body: hit.entry.body, part: hit.part, z: hit.entry.z, to: [hit.entry.body.x[hit.part], hit.entry.body.y[hit.part]] }; stage.onDrag(e); return true; };
stage.onDrag = e => { const p = stage.under(e, held.z); if (p) held.to = [p.x, Math.max(p.y, show.world.height(p.x) + 0.1)]; };
stage.onDrop = () => { held = null; };
stage.onPick = entry => { if (show && show.kind !== 'choice') pick(entry && entry !== chosen ? entry : null); };
function pull() {
  const { body: p, part, to } = held, f = v => Math.max(-3200, Math.min(3200, v)), k = p.w[part] * DT * 0.35;
  p.vx[part] += (f((to[0] - p.x[part]) * 5200) - p.vx[part] * 260) * k; p.vy[part] += (f((to[1] - p.y[part]) * 5200) - p.vy[part] * 260 + p.kg * 9) * k;
}

// ---- the loop ------------------------------------------------------------------------------------------------------------------
let owed = 0, before = performance.now(), clock = 0, listed = 0;
const goal = stage.target.clone();
const over = () => show.type === 'bout' ? show.bout.over > 0 : show.entries.every(e => e.runner.fell || e.runner.done);
function advance(dt) {
  show.clock += dt;
  if (show.kind === 'choice') return;
  show.slow = Math.max(0, (show.slow || 0) - dt);
  owed = Math.min(owed + dt * speed * (show.slow > 0 ? 0.28 : 1), 0.12);
  const until = performance.now() + 20;
  while (owed >= DT && performance.now() < until) {
    owed -= DT;
    if (show.type === 'bout') { show.bout.step(); continue; }
    if (show.type === 'play') {
      const { runner } = show.entries[0]; if (held) pull(); runner.step();
      if (runner.done || (runner.fell && !held && runner.steps - runner.fell > 2.2 / DT)) { const x = runner.body.x[PELVIS]; runner.restart(); if (Math.abs(x) > 6) stage.jump(2, goal.y); }
      if (held && runner.fell) runner.body.force.fill(0.12);
      continue;
    }
    for (const e of show.entries) if (!e.runner.fell || e.runner.steps - e.runner.fell < 2.5 / DT) e.runner.step();
  }
  if (show.type === 'bout') {
    const { events } = show.bout;
    for (; show.seen < events.length; show.seen++) {
      const e = events[show.seen];
      if (e.down) { show.slow = 1.3; sound.thud(); stage.ring.joy = 1; } else { stage.ring.hit(e.x, e.y, e.pain, e.by); e.block ? sound.block() : sound.hit(e.pain); }
    }
    hud();
  }
  if (show.type === 'race' && !show.shot && show.entries[0].runner.steps * DT > REST) { show.shot = true; sound.start(); }
  if (show.type !== 'play' && over() && !show.ended) {
    show.ended = true; ranks(); if (show.type === 'bout') { sound.bell(3); stage.ring.joy = 1; }
    const w = show.type === 'bout' ? show.entries[show.bout.fighters.indexOf(show.bout.winner)] || null : standing()[0];
    show.wait = 3; show.onEnd?.(w); if (chosen) pick(chosen);
  } else if (show.ended && show.then && (show.wait -= dt * Math.max(1, speed / 2)) <= 0) { const { then } = show; show.then = null; then(); }
}
function aim() {
  if (show.type === 'bout') { const [a, b] = show.bout.fighters.map(f => f.body.x[PELVIS]); goal.set((a + b) / 2 * 0.55, 0.98, 0); return; }
  let x = 0;
  if (chosen) x = chosen.body.x[PELVIS]; else for (const e of show.entries) if (!e.runner.fell || show.entries.length === 1) x = Math.max(x, e.body.x[PELVIS]); else if (over()) x = Math.max(x, e.runner.score);
  goal.set(Math.max(2, x - (show.type === 'play' ? 0 : 2.4)), 0.9 + show.world.height(Math.max(0, x)), stage.views.track.z);
}
function loop(now) { requestAnimationFrame(loop); frame(now); }
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, now - before) / 1000);
  before = now;
  if (!show) return;
  if (!paused) { clock += dt; advance(dt); }
  if (now - listed > 160) { listed = now; ranks(); sound.cheer(paused || show.kind === 'choice' ? 0 : show.type === 'bout' ? 0.05 + 0.16 * stage.ring.joy : show.worldKey === 'stadion' && show.type === 'race' ? 0.045 : 0); }
  aim(); stage.scenery.fans.uniforms.joy.value = show.type === 'race' && show.ended ? 1 : 0.1;
  stage.frame(Math.max(dt, 0.001), clock, goal, show.type === 'race' && show.kind !== 'choice' && show.shot ? lead : null);
  const tags = $('tags').children, w = $('stage').clientWidth;
  for (let i = 0; i < tags.length; i++) {
    const own = tags[i] === show.leadTag, e = own ? chosen || lead : show.entries[i]; let seen = false, p;
    if (e && (!own || show.shot)) { p = stage.screen(e.body.x[HEAD], e.body.y[HEAD] + 0.34, e.z); seen = p.front && p.x > -80 && p.x < w + 80; if (own) { const t = `${e.name} ${metres(e.runner.score)}`; if (tags[i].textContent !== t) tags[i].textContent = t; } }
    tags[i].style.transform = seen ? `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)` : 'translate(-999px, 0)';
  }
}

// ---- controls -------------------------------------------------------------------------------------------------------------------
const svg = d => `<svg class="icon-svg" viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg>`, ICON = { play: svg('M5 2.5v15l13-7.5z'), pause: svg('M4 2h4v16H4zM12 2h4v16h-4z'), loud: svg('M2 7v6h4l5 4V3L6 7zM13 6.5a4 4 0 010 7v-2a2 2 0 000-3zM13 2.6a8 8 0 010 14.8v-2.1a6 6 0 000-10.6z'), quiet: svg('M2 7v6h4l5 4V3L6 7zM13 7.4L14.4 6 16.5 8.1 18.6 6 20 7.4 17.9 9.5 20 11.6 18.6 13 16.5 10.9 14.4 13 13 11.6 15.1 9.5z') };
function setPaused(v) { paused = v; $('play').innerHTML = v ? ICON.play : ICON.pause; $('play').setAttribute('aria-label', v ? 'Wznów' : 'Pauza'); }
function setSound(v) { sound.on = v; $('mute').innerHTML = v ? ICON.loud : ICON.quiet; $('mute').setAttribute('aria-label', v ? 'Wycisz dźwięk' : 'Włącz dźwięk'); }
$('play').onclick = () => setPaused(!paused); $('mute').onclick = () => setSound(!sound.on);
$('speeds').append(...[0.5, 1, 2, 4].map(v => { const b = Object.assign(document.createElement('button'), { textContent: v === 0.5 ? '½×' : `${v}×`, onclick: () => { speed = v; for (const o of $('speeds').children) o.setAttribute('aria-pressed', o === b); } }); b.setAttribute('aria-pressed', v === 1); return b; }));
$('skip').onclick = () => forward(10); $('skip-more').onclick = () => forward(50); $('solo').onclick = () => { banner(''); solo(); };
$('ancestors').onclick = () => { banner(''); ancestors(); }; $('bet').onclick = choice;
$('back').onclick = () => { banner(''); history.replaceState(null, '', location.pathname + location.search); generation(); };
for (const b of $('leagues').children) b.onclick = () => { if (busy || (league === b.dataset.league && show.kind === 'evolution')) return; league = b.dataset.league; banner(''); graph(); save(); generation(); };
$('world').append(...Object.entries(WORLDS).map(([k, w]) => new Option(w.name, k)));
$('world').onchange = async ev => {
  const world = ev.target.value; banner('');
  if (show?.kind === 'play') return cut(() => playground(show.entries[0], world));
  if (busy) return;
  setBusy(true); evo().world = world;
  try { await score(evo()); } finally { setBusy(false); }
  if (show.kind === 'ancestors') await ancestors(); else { await generation(); banner(WORLDS[world].name, 1800); }
};
let sure = 0;
$('reset').onclick = async () => {
  if (Date.now() - sure > 3000) { sure = Date.now(); $('reset').textContent = 'Na pewno?'; setTimeout(() => { $('reset').textContent = 'Od nowa'; }, 3000); return; }
  sure = 0; $('reset').textContent = 'Od nowa'; setBusy(true); banner(''); fresh(league, evo().world);
  try { await score(evo()); } finally { setBusy(false); }
  generation();
};
$('card-close').onclick = () => pick(null);
$('card-play').onclick = () => { const c = chosen; banner(''); cut(() => playground(c)); };
$('card-link').onclick = async () => {
  const url = `${location.href.split('#')[0]}#${encode(chosen.genome)}.${show.worldKey}.${chosen.family}-${chosen.id}.${encodeURIComponent(chosen.name)}`;
  try { await navigator.clipboard.writeText(url); $('card-link').textContent = 'Skopiowany'; } catch { prompt('Link do tej osoby', url); }
  setTimeout(() => { $('card-link').textContent = 'Kopiuj link'; }, 1600);
};
for (const b of document.querySelectorAll('[data-act]')) { b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); act(b.dataset.act, true, b); }; b.onpointerup = b.onpointercancel = () => act(b.dataset.act, false, b); }
addEventListener('pointerdown', () => sound.wake()); addEventListener('keydown', () => sound.wake());
addEventListener('keydown', e => {
  const a = KEYS[e.key.toLowerCase()];
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (show?.kind === 'solo' && a) { e.preventDefault(); if (!e.repeat) act(a, true, document.querySelector(`[data-act=${a}]`)); return; }
  if (e.target.closest?.('button, select, input')) return;
  if (e.key === ' ') { e.preventDefault(); setPaused(!paused); } else if (e.key === 'Escape') pick(null);
});
addEventListener('keyup', e => { const a = KEYS[e.key.toLowerCase()]; if (a) act(a, false, document.querySelector(`[data-act=${a}]`)); });
addEventListener('blur', () => hands.held.clear());
function visitor() {
  const [code, world, family, name] = location.hash.slice(1).split('.'), genome = code && decode(code);
  if (!genome) return false;
  let label = 'Ktoś z linku'; const [f, id] = String(family).split('-').map(v => parseInt(v, 10));
  try { label = decodeURIComponent(name || '').slice(0, 40) || label; } catch { /* broken link text: keep the default */ }
  cut(() => playground({ genome, name: label, family: f > 0 ? f : 1, id: id > 0 ? id : 1 }, WORLDS[world] ? world : 'stadion'));
  return true;
}
addEventListener('hashchange', visitor);

new ResizeObserver(() => { const px = $('stage').clientHeight - $('dock').offsetTop; stage.cover(px); $('stage').style.setProperty('--dock', `${px}px`); }).observe($('dock'));
setBusy(true); setPaused(false); setSound(true); $('fade').classList.add('on');
const saved = store.read();
if (Number.isFinite(saved?.coins)) coins = saved.coins;
if (saved?.league === 'fight') league = 'fight';
load('walk', saved?.walk); load('fight', saved?.fight);
await score(leagues.walk); await score(leagues.fight); graph();
if (!visitor()) generation();
while (!show) await pause(40);  // the buttons wake up once there is something to look at
setBusy(false);
requestAnimationFrame(loop);
