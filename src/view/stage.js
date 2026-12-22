import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { People } from './people.js';
import { Ring } from './ring.js';
import { Scenery } from './scenery.js';

const SUN = new THREE.Vector3(0.5, 0.55, 0.62).normalize(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// where the camera stands: from the side and from afar, like on television
const VIEWS = { track: { turn: 0.3, lift: 0.185, away: 25, z: -7.5, y: 0.9, near: 6, far: 60 }, ring: { turn: 0.16, lift: 0.12, away: 7.8, z: 0, y: 0.98, near: 3.5, far: 16 } };

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true; this.renderer.debug.checkShaderErrors = !!import.meta.env?.DEV;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.2, 900);
    const room = new THREE.PMREMGenerator(this.renderer).fromScene(new RoomEnvironment(), 0.04).texture;
    this.outside = new THREE.Scene(); this.inside = new THREE.Scene(); this.inside.background = new THREE.Color('#050609'); this.inside.fog = new THREE.Fog('#050609', 12, 34);
    this.outside.environment = this.inside.environment = room; this.inside.environmentIntensity = 0.13;
    this.sun = new THREE.DirectionalLight('#fff', 2.6); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 1.8;
    Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 130 });
    this.outside.add(this.sun, this.sun.target);
    this.people = { track: new People(this.outside), ring: new People(this.inside) };
    this.scenery = new Scenery(this.outside); this.scenery.uniforms.sun.value.set(-0.62, 0.2, -0.76).normalize();
    this.ring = new Ring(); this.inside.add(this.ring);
    this.mark = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.47, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.9, depthWrite: false })); this.outside.add(this.mark);
    this.views = structuredClone(VIEWS); this.place = 'track'; this.target = new THREE.Vector3(0, 0.9, -7); this.speed = new THREE.Vector3(); this.quality = 1; this.slow = 0;
    this.pointers = new Map(); this.moved = 0; this.ray = new THREE.Raycaster();
    this.listen();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }
  get entries() { return this.people[this.place].people; }
  get view() { return this.views[this.place]; }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * this.quality); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 46 : w / h < 1.3 ? 36 : 30;
    this.camera.setViewOffset(w, h, 0, (this.covered || 0) * 0.42, w, h);  // people stay above the panel at the bottom
  }
  cover(px) { if (px !== this.covered) { this.covered = px; this.resize(); } }
  /** onPick(entry | null) for a click; onGrab(hit, event) may claim a drag and gets onDrag / onDrop. */
  listen() {
    const c = this.canvas, spread = () => { const [a, b] = [...this.pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, zoom = k => { const v = this.view; v.away = clamp(v.away * k, v.near, v.far); };
    c.addEventListener('pointerdown', e => {
      c.setPointerCapture(e.pointerId); this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.moved = 0;
      if (this.pointers.size === 1) this.grabbing = this.onGrab?.(this.nearest(e.clientX, e.clientY, 70), e) || false;
      if (this.pointers.size === 2) this.wide = spread();
    });
    c.addEventListener('pointermove', e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y, v = this.view;
      this.moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
      if (this.grabbing) return this.onDrag?.(e);
      if (this.pointers.size === 2) { const now = spread(); zoom(this.wide / now); this.wide = now; return; }
      v.turn = this.place === 'ring' ? clamp(v.turn - dx * 0.005, -1.1, 1.1) : v.turn - dx * 0.005; v.lift = clamp(v.lift + dy * 0.004, 0.03, 1.3);
    });
    const up = e => {
      if (!this.pointers.delete(e.pointerId)) return;
      if (this.grabbing) { this.grabbing = false; this.onDrop?.(); } else if (this.moved < 6 && e.type === 'pointerup') this.onPick?.(this.nearest(e.clientX, e.clientY, 45)?.entry || null);
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });
  }
  screen(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera), r = this.canvas.getBoundingClientRect();
    return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height, front: v.z < 1 };
  }
  nearest(x, y, within) {
    let best = null, close = within;
    for (const entry of this.entries) for (let i = 0; i < entry.body.x.length; i++) {
      const p = this.screen(entry.body.x[i], entry.body.y[i], entry.z), d = Math.hypot(p.x - x, p.y - y);
      if (p.front && d < close) { close = d; best = { entry, part: i }; }
    }
    return best;
  }
  /** Where the pointer meets the plane in which this person moves. */
  under(e, z) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), this.camera);
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3());
  }
  use(place, key, world) {
    this.place = place;
    if (place === 'ring') return;
    this.scenery.use(key, world); this.world = world;
    this.sun.color.set(this.scenery.look.sun); this.sun.intensity = this.scenery.look.light;
    this.outside.environmentIntensity = this.scenery.look.night ? 0.12 : 0.55;
  }
  jump(x, y) { this.target.set(x, y, this.view.z); this.speed.set(0, 0, 0); }
  /** The camera is a heavy thing on a spring: it never jumps, whoever takes the lead. */
  frame(dt, time, goal, leader) {
    const { camera, target: t, speed: v, view } = this, calm = this.place === 'ring' ? 2.2 : 1.7;
    for (const [k, w, most] of [['x', calm, 9], ['y', 1.1, 2], ['z', 1.1, 3]]) { v[k] = clamp(v[k] + ((goal[k] - t[k]) * w * w - 2 * w * v[k]) * dt, k === 'x' ? -3 : -most, most); t[k] += v[k] * dt; }  // back only slowly
    const flat = Math.cos(view.lift) * view.away, turn = view.turn + (this.place === 'ring' ? Math.sin(time * 0.13) * 0.1 : 0);
    camera.position.set(t.x + Math.sin(turn) * flat, t.y + Math.sin(view.lift) * view.away, t.z + Math.cos(turn) * flat);
    if (this.place === 'track') camera.position.y = Math.max(camera.position.y, this.world.height(camera.position.x) + 0.5);
    camera.lookAt(t.x, t.y, t.z);
    this.people[this.place].update(time);
    if (this.place === 'ring') { this.ring.update(dt, time); this.renderer.render(this.inside, camera); } else {
      this.sun.position.copy(t).addScaledVector(SUN, 60); this.sun.target.position.copy(t);
      this.mark.visible = !!leader; if (leader) { const x = leader.body.x[0]; this.mark.position.set(x, this.world.height(x) + 0.025, leader.z); }
      this.scenery.update(t, camera, time); this.renderer.render(this.outside, camera);
    }
    // a weak graphics card gets fewer pixels and less grass first, then no shadows
    this.slow = dt > 0.028 && dt < 0.2 ? this.slow + 1 : Math.max(0, this.slow - 2);
    if (this.slow > 90) { this.slow = 0; if (this.quality > 0.55) { this.quality *= 0.8; this.scenery.grass.geometry.instanceCount *= 0.5; this.resize(); } else this.sun.castShadow = this.ring.key.castShadow = false; }
  }
}
