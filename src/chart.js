// Two lines on one scale: the best and the typical creature of every generation.
const NS = 'http://www.w3.org/2000/svg';
const el = (name, at, text) => { const e = document.createElementNS(NS, name); for (const k in at) e.setAttribute(k, at[k]); if (text !== undefined) e.textContent = text; return e; };
export const metres = v => `${(Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace('-0,0', '0,0')} m`;
export const points = v => `${Math.round(v)} pkt`;

export function chart(box, onPick) {
  let past = [], worlds = {}, unit = metres;
  const tip = Object.assign(document.createElement('div'), { id: 'tip', hidden: true }), svg = el('svg', { role: 'img' });
  box.append(svg, tip);
  let place = null;
  const at = e => { if (!place || !past.length) return null; const r = svg.getBoundingClientRect(); return Math.min(past.length - 1, Math.max(0, Math.round((e.clientX - r.left - place.left) / place.step))); };
  const hide = () => { tip.hidden = true; svg.querySelector('.cross')?.remove(); };
  svg.addEventListener('pointermove', e => {
    const i = at(e);
    if (i === null) return;
    hide(); tip.hidden = false;
    const p = past[i], x = place.left + i * place.step;
    tip.textContent = `Pokolenie ${p.g}: ${p.name}, ${unit(p.best)}`;
    tip.style.left = `${Math.min(box.clientWidth - tip.offsetWidth / 2, Math.max(tip.offsetWidth / 2, x))}px`;
    const g = el('g', { class: 'cross' });
    g.append(el('line', { x1: x, x2: x, y1: place.top, y2: place.bottom, stroke: '#f6f3ea', 'stroke-opacity': 0.35 }), el('circle', { cx: x, cy: place.y(p.best), r: 5, fill: '#ff6a42', stroke: '#17150f', 'stroke-width': 2 }));
    svg.append(g);
  });
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('click', e => { const i = at(e); if (i !== null) onPick(past[i]); });
  function draw() {
    const w = box.clientWidth, h = box.clientHeight, left = 4, right = 62, top = 13, bottom = h - 15;
    svg.replaceChildren();
    if (!past.length || w < 60) return;
    const most = Math.max(unit === metres ? 3 : 20, ...past.map(p => p.best)) * 1.05, step = (w - left - right) / Math.max(1, past.length - 1), y = v => bottom - Math.max(0, v) / most * (bottom - top), x = i => left + i * step;
    place = { left, step, top, bottom, y };
    svg.setAttribute('aria-label', `Najlepszy wynik: ${unit(past.at(-1).best)} w pokoleniu ${past.at(-1).g}`);
    svg.append(el('line', { x1: left, x2: w - right, y1: bottom, y2: bottom, stroke: '#f6f3ea', 'stroke-opacity': 0.2 }));
    let free = -1e9;
    past.forEach((p, i) => {
      if (i && past[i - 1].world === p.world) return;
      if (i) svg.append(el('line', { x1: x(i), x2: x(i), y1: top - 4, y2: bottom, stroke: '#f6f3ea', 'stroke-opacity': 0.25, 'stroke-dasharray': '3 4' }));
      if (x(i) > free && x(i) < w - right - 50) { svg.append(el('text', { x: x(i) + (i ? 5 : 0), y: 10 }, worlds[p.world]?.name || '')); free = x(i) + 70; }
    });
    const line = (key, color, width) => {
      const d = past.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join('');
      if (key === 'best') svg.append(el('path', { d: `${d}L${x(past.length - 1)} ${bottom}L${left} ${bottom}Z`, fill: color, 'fill-opacity': 0.1 }));
      svg.append(el('path', { d, fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }), el('circle', { cx: x(past.length - 1), cy: y(past.at(-1)[key]), r: 4, fill: color }));
    };
    line('typical', '#a39d8f', 2); line('best', '#ff6a42', 2);
    const end = past.at(-1), a = y(end.best), b = Math.max(y(end.typical), a + 15), lx = w - right + 9, lift = Math.max(0, b - bottom);
    svg.append(el('text', { x: lx, y: a + 4 - lift, class: 'strong' }, unit(end.best)), el('text', { x: lx, y: b + 4 - lift }, unit(end.typical)));
    svg.append(el('text', { x: left, y: h - 2 }, `pok. ${past[0].g}`));
    if (past.length > 1) svg.append(el('text', { x: w - right, y: h - 2, 'text-anchor': 'end' }, end.g));
  }
  new ResizeObserver(draw).observe(box);
  return { set(list, names, format) { past = list; worlds = names; unit = format; hide(); draw(); } };
}
