import * as THREE from 'three';
import { NOISE } from './noise.js';
import { audience } from './crowd.js';
import { LOG } from '../sim/world.js';
import { random } from '../sim/random.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// ground: 0 grass, 1 sand, 2 rock, 3 ice, 4 moon dust, 5 running track
export const LOOKS = {
  stadion: { sky: ['#2f6bb3', '#f3d9b8'], fog: '#e2d3c0', ground: ['#3f5a24', '#557433'], hills: ['#4b6650', '#93a597'], sun: '#ffe3b8', light: 3.4, thing: 'tree', things: ['#35521f', '#456326', '#5b7030'], kind: 5 },
  klody: { sky: ['#3d78bd', '#d3e0e2'], fog: '#c6d4d2', ground: ['#445722', '#647436'], hills: ['#3f5c42', '#7f9a8c'], sun: '#fff0d2', light: 3.1, thing: 'tree', things: ['#2f4d1f', '#3f5f26', '#55702f'], kind: 0 },
  wydmy: { sky: ['#5b86b4', '#ecd2a6'], fog: '#e6cda4', ground: ['#c79a5e', '#d9b27a'], hills: ['#a9794a', '#cfa678'], sun: '#ffe2b0', light: 3.3, thing: 'cactus', things: ['#4d6b3c', '#5c7844', '#48623e'], kind: 1 },
  schody: { sky: ['#4b5f86', '#e8bd9c'], fog: '#cdb09f', ground: ['#7d7166', '#94877a'], hills: ['#5f5a63', '#96858a'], sun: '#ffd9b0', light: 3.0, thing: 'rock', things: ['#8a7d70', '#75695f', '#9b8d7e'], kind: 2 },
  lod: { sky: ['#4f86b5', '#dfeaf0'], fog: '#dbe7ed', ground: ['#a9cbd9', '#cfe2ea'], hills: ['#93b1c4', '#c4d6e0'], sun: '#fff8ec', light: 2.6, thing: 'crystal', things: ['#a5cddd', '#bfdde8', '#8fbcd2'], kind: 3 },
  ksiezyc: { sky: ['#010104', '#05060c'], fog: '#0b0c12', ground: ['#6d6b69', '#86837f'], hills: ['#4d4b4a', '#33323a'], sun: '#ffffff', light: 3.6, thing: 'rock', things: ['#7b7875', '#8f8b87', '#66635f'], kind: 4, night: true },
};
const own = random(4);
function rough(g, much, size) {  // stone and leaves are never smooth: push the surface in and out, the same way at the same place
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4);
  const p = g.getAttribute('position'), wave = (x, y, z) => Math.sin(x * size + 1.3) * Math.sin(y * size * 1.1 + 4) * Math.sin(z * size * 0.9 + 2) + 0.5 * Math.sin(x * size * 2.3 + y * 3) * Math.sin(z * size * 2.1 + 1);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + much * wave(x, y, z); p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals();
  return g;
}
const tinted = (g, r, green = r, b = r) => {
  if (g.index) g = g.toNonIndexed();
  const n = g.getAttribute('position').count, c = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) c.set([r, green, b], 3 * i);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g;
};
const ball = (r, x, y, z, detail = 3, much = 0.14, size = 5) => rough(new THREE.IcosahedronGeometry(r, detail), much, size / r).translate(x, y, z);
const pillar = (r, h) => { const g = new THREE.CapsuleGeometry(r, h, 8, 28), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
const SHAPES = {
  tree: () => [tinted(new THREE.CylinderGeometry(0.11, 0.2, 1.9, 9).translate(0, 0.95, 0), 0.75, 0.42, 0.42), tinted(new THREE.CylinderGeometry(0.04, 0.08, 1, 6).rotateZ(-0.8).translate(0.35, 1.7, 0), 0.75, 0.42, 0.42),
    ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = i ? 0.75 : 0; const s = 0.85 + 0.35 * own(); return tinted(ball(0.52 + 0.2 * own(), Math.cos(a) * r, 2.35 + 0.75 * own(), Math.sin(a) * r, 3, 0.2, 4), s); })],
  cactus: () => [tinted(pillar(0.34, 2.1).translate(0, 1.3, 0), 1), tinted(pillar(0.19, 0.8).translate(0.78, 1.75, 0), 0.95), tinted(pillar(0.17, 0.6).translate(-0.7, 1.35, 0), 0.95), tinted(pillar(0.16, 0.5).rotateZ(Math.PI / 2).translate(0.45, 1.3, 0), 0.9), tinted(pillar(0.14, 0.4).rotateZ(Math.PI / 2).translate(-0.4, 1.0, 0), 0.9)],
  crystal: () => [[0.5, 2.3, 0, 0, 0], [0.36, 1.6, 0.55, 0.1, -0.35], [0.3, 1.3, -0.5, 0.2, 0.4], [0.24, 0.9, 0.1, 0.55, 0.1]].map(([r, h, x, z, lean], i) => tinted(rough(new THREE.CylinderGeometry(r * 0.12, r, h, 6, 3), 0.05, 4).translate(0, h / 2 - 0.1, 0).rotateZ(lean).translate(x, 0, z), 1 - 0.05 * i)),
  rock: () => [tinted(ball(0.95, 0, 0, 0, 3, 0.13, 3).scale(1.25, 0.75, 1).translate(0, 0.3, 0), 1), tinted(ball(0.42, 1.15, 0.12, 0.4, 2, 0.15, 3), 0.9), tinted(ball(0.24, -1.0, 0.08, 0.7, 2, 0.15, 3), 1.05)],
};
export const LANES = 16, LANE = 1.25, laneZ = i => -i * LANE;
const NEAR = LANE / 2, FAR = -(LANES - 0.5) * LANE;
const LONG = 130, PARTS = 1300, DEEP = 520, ROWS = 9, COLUMNS = 24, GAP = 6;
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export class Scenery {
  constructor(scene) {
    this.scene = scene;
    this.uniforms = { one: { value: new THREE.Color() }, two: { value: new THREE.Color() }, up: { value: new THREE.Color() }, down: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, night: { value: 0 }, far: { value: new THREE.Color() }, near: { value: new THREE.Color() }, drift: { value: 0 }, kind: { value: 0 }, time: { value: 0 }, centre: { value: new THREE.Vector3() } };
    const g = this.ground = new THREE.PlaneGeometry(LONG, DEEP, PARTS, 1).rotateX(-Math.PI / 2), m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.35 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { one: this.uniforms.one, two: this.uniforms.two, kind: this.uniforms.kind });
      s.vertexShader = 'varying vec3 vAt; varying float vSlope;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vSlope = normal.x;');
      s.fragmentShader = `varying vec3 vAt; varying float vSlope; uniform vec3 one, two; uniform float kind; float landHeight = 0.0, landRough = 0.95;
        ${NOISE}
        const float NEAR = ${NEAR.toFixed(3)}, FAR = ${FAR.toFixed(3)}, LANE = ${LANE.toFixed(3)};
        vec3 soil() {
          vec3 p = vec3(vAt.x, 0.0, vAt.z); float w = fwidth(vAt.x) + fwidth(vAt.z), near = smoothstep(0.30, 0.03, w), mid = smoothstep(2.0, 0.2, w);
          float big = cloud(p * 0.12), some = cloud(p * 0.9 + 9.0), fine = near > 0.0 ? cloud(p * 9.0) : 0.5; vec3 c = mix(one, two, smoothstep(0.3, 0.7, big * 0.55 + some * 0.45));
          if (kind < 0.5 || kind > 4.5) { c *= 0.75 + 0.5 * mix(0.5, fine, near); c = mix(c, vec3(0.33, 0.24, 0.14), (kind > 4.5 ? 0.12 : 0.5) * smoothstep(0.62, 0.74, some)); landHeight = near * fine * 0.05; }
          else if (kind < 1.5) { float ripple = sin(vAt.x * 7.0 + 3.5 * cloud(p * 0.7) + 0.7 * vAt.z); landHeight = mid * ripple * 0.012 + near * fine * 0.006; c *= 0.94 + 0.05 * ripple * mid + 0.12 * (fine - 0.5) * near; landRough = 0.9; }
          else if (kind < 2.5) { vec3 k = cells(p * 0.45 + 0.12 * some); float crack = smoothstep(0.02, 0.09, k.y - k.x); c *= (0.80 + 0.3 * k.z) * mix(1.0, 0.45 + 0.55 * crack, mid) * (0.8 + 0.4 * mix(0.5, fine, near)); landHeight = mid * crack * 0.03 + near * fine * 0.03; }
          else if (kind < 3.5) { vec3 k = cells(p * 0.3 + 0.35 * some); float crack = smoothstep(0.035, 0.0, k.y - k.x) * mid; float snow = smoothstep(0.50, 0.62, some * 0.6 + big * 0.4); c = mix(c * (0.8 + 0.25 * k.z), vec3(0.93, 0.97, 1.0), max(crack * 0.7, snow * 0.85)); landRough = mix(0.14, 0.85, snow); landHeight = snow * (0.02 + 0.02 * fine) * mid; }
          else if (kind < 4.5) { vec3 k = cells(p * 0.28), q = cells(p * 1.1 + 4.0); float whole = smoothstep(0.0, 0.12, k.y - k.x), bowl = whole * smoothstep(0.42, 0.30, k.x) * step(0.45, k.z), rim = whole * smoothstep(0.09, 0.0, abs(k.x - 0.42)) * step(0.45, k.z), small = smoothstep(0.0, 0.12, q.y - q.x) * smoothstep(0.30, 0.16, q.x) * step(0.6, q.z); landHeight = mid * (0.13 * rim - 0.16 * bowl - 0.05 * small) + near * fine * 0.03; c *= (1.0 - 0.22 * bowl + 0.18 * rim - 0.1 * small) * (0.82 + 0.36 * mix(0.5, fine, near)); }
          float track = smoothstep(0.02, -0.02, max(vAt.z - NEAR, FAR - vAt.z)), wx = fwidth(vAt.x) + 0.001, wz = fwidth(vAt.z) + 0.001;
          if (kind > 4.5) {
            float grain = near > 0.0 ? value3(p * 95.0) : 0.5; vec3 tartan = mix(vec3(0.235, 0.058, 0.036), vec3(0.31, 0.085, 0.05), some) * (0.82 + 0.36 * mix(0.5, grain, near));
            float kerb = smoothstep(0.05 + wz, 0.05, abs(vAt.z - NEAR - 0.06)); c = mix(c, tartan, track); c = mix(c, vec3(0.85), kerb); landRough = mix(landRough, 0.82, track); landHeight = mix(landHeight, near * grain * 0.004, track);
            float lane = abs(fract((vAt.z - NEAR) / LANE + 0.5) - 0.5) * LANE; c = mix(c, vec3(0.86, 0.84, 0.80), track * (1.0 - smoothstep(0.02, 0.02 + wz, lane)) * 0.92);
          }
          float five = abs(fract(vAt.x / 5.0 + 0.5) - 0.5) * 5.0, thick = abs(vAt.x) < 2.5 ? 0.05 : 0.022;
          float chalk = (1.0 - smoothstep(thick, thick + wx, five)) * track * (abs(vAt.x) < 2.5 ? 0.95 : 0.55) * step(-1.0, vAt.x);
          return mix(c, vec3(0.90), chalk) * (1.0 + 0.45 * vSlope);
        }\n` + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = soil();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = landRough;')
        .replace('#include <normal_fragment_maps>', 'normal = bumped(-vViewPosition, normal, landHeight);');
    };
    this.land = Object.assign(new THREE.Mesh(g, m), { receiveShadow: true, frustumCulled: false });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(380, 48, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDir; uniform vec3 up, down, sun, far, near; uniform float night, drift, time;
        ${NOISE.slice(0, NOISE.indexOf('vec3 cells'))}
        float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float ridge(float a, float s) { return sin(a * 5.0 + s) * 0.5 + sin(a * 11.0 + s * 2.3) * 0.28 + sin(a * 23.0 + s * 4.1) * 0.1; }
        void main() {
          vec3 d = normalize(vDir); float a = atan(d.z, d.x);
          vec3 c = mix(down, up, pow(clamp(d.y * 1.5, 0.0, 1.0), 0.65));
          float s = dot(d, sun);
          c += (1.0 - night) * (vec3(1.0, 0.93, 0.75) * (smoothstep(0.9965, 0.9975, s) * 0.9 + pow(max(s, 0.0), 24.0) * 0.28));
          if (night < 0.5 && d.y > 0.02) { vec2 q = d.xz / (d.y + 0.12) * 1.1 + vec2(time * 0.004, 0.0); float puff = cloud(vec3(q * 1.3, 2.0)) * 0.7 + cloud(vec3(q * 4.0, 5.0)) * 0.3, thick = smoothstep(0.50, 0.72, puff) * smoothstep(0.02, 0.16, d.y);
            c = mix(c, mix(vec3(0.72, 0.74, 0.80), vec3(1.0, 0.97, 0.92), smoothstep(0.75, 0.50, puff) * 0.6 + 0.4 * max(s, 0.0)), thick * 0.85); }
          if (night > 0.5) {
            vec3 cell = floor(d * 130.0); float n = h(cell); vec3 q = fract(d * 130.0) - 0.5;
            c += vec3(0.9, 0.93, 1.0) * step(0.9925, n) * smoothstep(0.32, 0.0, length(q)) * smoothstep(0.02, 0.2, d.y);
            vec3 e = normalize(vec3(-0.46, 0.2, -0.87)); float r = distance(d, e) / 0.09;
            if (r < 1.0) { vec3 q = vec3((d - e).xy / 0.09, sqrt(1.0 - r * r)); float land = smoothstep(0.50, 0.54, cloud(q * 1.7 + 3.0)), dry = cloud(q * 4.0 + 8.0), veil = smoothstep(0.50, 0.72, cloud(q * vec3(2.2, 4.6, 2.2) + 20.0));
              vec3 earth = mix(vec3(0.015, 0.07, 0.22), mix(vec3(0.07, 0.16, 0.05), vec3(0.36, 0.26, 0.14), smoothstep(0.4, 0.6, dry)), land); earth = mix(earth, vec3(0.92), max(veil * 0.9, smoothstep(0.86, 0.95, abs(q.y))));
              c = earth * (0.02 + 1.25 * clamp(dot(q, normalize(vec3(0.7, 0.35, 0.55))), 0.0, 1.0)) + vec3(0.2, 0.45, 1.0) * 0.25 * pow(1.0 - q.z, 3.0); }
            else c += vec3(0.25, 0.5, 1.0) * 0.12 * smoothstep(1.12, 1.0, r);
          }
          float aa = 0.0015;
          c = mix(c, near, smoothstep(aa, -aa, d.y - 0.075 - 0.035 * ridge(a + drift * 0.6, 1.0)));
          c = mix(c, far, smoothstep(aa, -aa, d.y - 0.035 - 0.022 * ridge(a * 1.3 + drift, 4.0)));
          c = mix(c, down, smoothstep(0.03, -0.01, d.y));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.sky.renderOrder = -1; this.sky.frustumCulled = false;
    this.things = Object.fromEntries(Object.entries(SHAPES).map(([k, make]) => {
      const mesh = new THREE.InstancedMesh(mergeGeometries(make().map(p => { p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; })), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: k === 'crystal' ? 0.15 : 0.9, flatShading: k === 'crystal', envMapIntensity: 0.5 }), ROWS * COLUMNS);
      if (k !== 'crystal') mesh.material.onBeforeCompile = s => {
        s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
        s.fragmentShader = `varying vec3 vRest; float thingHeight = 0.0;\n${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          float w = fwidth(vRest.x) + fwidth(vRest.y) + fwidth(vRest.z); vec3 k = cells(vRest * ${k === 'tree' ? '9.0' : '5.0'}); float near = smoothstep(0.16, 0.03, w), big = cloud(vRest * 3.0);
          diffuseColor.rgb *= (0.62 + 0.76 * big) * mix(1.0, ${k === 'tree' ? '0.45 + 0.9 * k.z - 0.35 * k.x' : '0.8 + 0.4 * cloud(vRest * 14.0)'}, near); thingHeight = near * (${k === 'tree' ? '0.05 * k.z - 0.05 * k.x' : '0.03 * cloud(vRest * 14.0)'}) + 0.05 * big;`)
          .replace('#include <normal_fragment_maps>', 'normal = bumped(-vViewPosition, normal, thingHeight);');
      };
      Object.assign(mesh, { castShadow: true, receiveShadow: true, frustumCulled: false, visible: false });
      return [k, mesh];
    }));
    this.grass = this.meadow();
    this.boards = Array.from({ length: 28 }, () => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 128 }), map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      const group = new THREE.Group(), post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 8), new THREE.MeshStandardMaterial({ color: '#d9d5ca', roughness: 0.6 })), board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshStandardMaterial({ map, roughness: 0.85, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
      post.position.y = 0.8; board.position.set(0, 1.75, 0.08); post.castShadow = true;
      group.add(post, board); group.userData = { canvas, map, value: null };
      return group;
    });
    const bark = new THREE.MeshStandardMaterial({ roughness: 0.95, color: '#6b4a30' });
    bark.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      s.fragmentShader = `varying vec3 vRest; float barkHeight = 0.0;\n${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat k = cloud(vec3(vRest.x * 14.0, vRest.y * 14.0, vRest.z * 1.6)); diffuseColor.rgb *= 0.45 + 1.1 * k; barkHeight = k * 0.03;').replace('#include <normal_fragment_maps>', 'normal = bumped(-vViewPosition, normal, barkHeight);');
    };
    this.logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(LOG.wide, LOG.wide, NEAR - FAR + 0.8, 20).rotateX(Math.PI / 2), bark, 24);
    Object.assign(this.logs, { castShadow: true, receiveShadow: true, frustumCulled: false });
    // the grandstand behind the track
    this.stand = new THREE.Group();
    const grey = new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: '#3a3f47', roughness: 0.6, metalness: 0.4 }), wall = new THREE.MeshStandardMaterial({ color: '#1f3b4d', roughness: 0.7 }), roof = new THREE.MeshStandardMaterial({ color: '#efece4', roughness: 0.6 }), seats = [], rnd = random(5), box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.stand.add(o); };
    box(120, 1.0, 0.18, wall, 0, 0.5, FAR - 8);
    for (let k = 0; k < 8; k++) {
      const y = 1.0 + k * 0.46, z = FAR - 9 - k * 0.92;
      box(120, y, 0.92, grey, 0, y / 2, z);
      for (let x = 0; x < 88; x += 0.62) if (rnd() < 0.86) seats.push([x + rnd() * 0.14, y, z + 0.05, (rnd() - 0.5) * 0.5]);
    }
    box(120, 0.18, 8.6, roof, 0, 7.6, FAR - 13.2); box(120, 0.5, 0.2, wall, 0, 7.5, FAR - 8.9);
    for (let x = -56; x <= 56; x += 8) box(0.2, 7.6, 0.2, dark, x, 3.8, FAR - 16.9);
    this.fans = audience(seats, { loop: 88 }); this.fans.castShadow = false; this.stand.add(this.fans);
    scene.add(this.logs, this.stand, this.grass, this.land, this.sky, ...Object.values(this.things), ...this.boards);
  }

  /** Blades around the camera target; the vertex shader wraps them, so the meadow never ends. */
  meadow() {
    const blade = [], bend = [], g = new THREE.InstancedBufferGeometry(), n = 60000, put = new Float32Array(4 * n);
    for (let b = 0; b < 4; b++) {
      const a = b * 1.7, x = Math.cos(a * 2.3) * 0.09, z = Math.sin(a * 3.1) * 0.09, dx = Math.cos(a) * 0.022, dz = Math.sin(a) * 0.022, h = 0.75 + 0.25 * Math.sin(b * 5.1), lx = Math.sin(a) * 0.13, lz = Math.cos(a) * 0.13;
      const p = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + lx * 0.35 - dx * 0.7, h * 0.55, z + lz * 0.35 - dz * 0.7], [x + lx * 0.35 + dx * 0.7, h * 0.55, z + lz * 0.35 + dz * 0.7], [x + lx, h, z + lz]];
      for (const i of [0, 1, 2, 2, 1, 3, 2, 3, 4]) { blade.push(...p[i]); bend.push(p[i][1]); }
    }
    for (let i = 0; i < n; i++) put.set([own() * 46, own() * 42, own() * 6.28, own()], 4 * i);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(blade), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(blade.map((_, i) => i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('put', new THREE.InstancedBufferAttribute(put, 4)); g.instanceCount = n;
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.5 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { centre: this.uniforms.centre, time: this.uniforms.time, one: this.uniforms.one, two: this.uniforms.two, kind: this.uniforms.kind });
      s.vertexShader = 'attribute vec4 put; uniform vec3 centre; uniform float kind; uniform float time; varying float vTall, vOwn;\n' + s.vertexShader.replace('#include <begin_vertex>', `
        vec2 at = mod(put.xy - centre.xz + vec2(23.0, 28.0), vec2(46.0, 42.0)) - vec2(23.0, 28.0); float edge = smoothstep(23.0, 18.0, abs(at.x)) * smoothstep(-28.0, -20.0, at.y), gz = at.y + centre.z, inside = step(${(FAR - 0.1).toFixed(3)}, gz) * step(gz, ${(NEAR + 0.12).toFixed(3)});
        edge *= mix(1.0, kind > 4.5 ? 0.0 : 0.42, inside);
        float big = (0.07 + 0.10 * put.w) * edge, c = cos(put.z), k = sin(put.z), wind = sin(time * 1.6 + (at.x + centre.x) * 0.35 + (at.y + centre.z) * 0.2) * 0.12 * position.y * position.y;
        vec3 transformed = vec3(position.x * c - position.z * k + wind, position.y, position.x * k + position.z * c) * vec3(big * 1.5, big, big * 1.5) + vec3(at.x + centre.x, 0.0, at.y + centre.z); vTall = position.y; vOwn = put.w;`);
      s.fragmentShader = 'varying float vTall, vOwn; uniform vec3 one, two;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(one * 0.55, mix(two * 1.35, vec3(0.42, 0.36, 0.14), step(0.86, vOwn) * 0.7), vTall) * (0.8 + 0.4 * vOwn);');
    };
    return Object.assign(new THREE.Mesh(g, m), { frustumCulled: false, receiveShadow: true });
  }

  use(key, world) {
    const look = LOOKS[key], u = this.uniforms;
    this.look = look; this.world = world; this.cell = null; this.tens = null; this.shift = null;
    u.one.value.set(look.ground[0]); u.two.value.set(look.ground[1]); u.up.value.set(look.sky[0]); u.down.value.set(look.sky[1]);
    u.far.value.set(look.hills[0]).lerp(new THREE.Color(look.fog), 0.35); u.near.value.set(look.hills[1]).lerp(new THREE.Color(look.fog), 0.45); u.night.value = look.night ? 1 : 0; u.kind.value = look.kind; this.grass.visible = look.kind === 0 || look.kind === 5; this.logs.visible = key === 'klody'; this.stand.visible = key === 'stadion';
    this.scene.fog = new THREE.Fog(look.fog, 40, look.night ? 400 : 230);
    for (const [k, mesh] of Object.entries(this.things)) mesh.visible = k === look.thing;
  }

  update(target, camera, time) {
    this.uniforms.time.value = time; this.uniforms.centre.value.copy(target);
    this.sky.position.copy(camera.position);
    this.uniforms.drift.value = target.x * 0.0012;
    const shift = Math.round(target.x / 10) * 10;
    if (shift !== this.shift) {
      this.shift = shift;
      const p = this.ground.getAttribute('position'), n = this.ground.getAttribute('normal'), height = this.world.drawn || this.world.height;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i) + shift, s = (height(x + 0.05) - height(x - 0.05)) / 0.1, l = Math.hypot(s, 1);
        p.setY(i, height(x)); n.setXYZ(i, -s / l, 1 / l, 0);
      }
      p.needsUpdate = n.needsUpdate = true;
    }
    this.land.position.set(shift, 0, -60);
    const cell = Math.round(target.x / GAP);
    if (this.cell !== cell) {
      this.cell = cell;
      const mesh = this.things[this.look.thing], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), color = new THREE.Color(), tree = this.look.thing === 'tree', first = this.look.kind === 5 ? -46 : -23;
      let i = 0;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) {
        const at = cell - COLUMNS / 2 - 4 + c, x = (at + 0.75 * hash(at, r)) * GAP, z = first - r * (tree ? 6 : 8) - hash(r, at) * 4, size = hash(at + 9, r) < 0.3 ? 0 : (tree ? 1.5 : 0.55) + (tree ? 1.1 : 0.9) * hash(at, r + 5) ** 2;
        q.setFromAxisAngle(up, hash(at, r + 2) * 6.3);
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, (this.world.drawn || this.world.height)(x) - 0.05, z), q, new THREE.Vector3(size, size, size)));
        mesh.setColorAt(i++, color.set(this.look.things[Math.floor(hash(at + 3, r + 1) * 3)]));
      }
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      const k = Math.round((target.x - LOG.first) / LOG.every);
      for (let n = 0; n < 24; n++) { const x = LOG.first + (k - 12 + n) * LOG.every; this.logs.setMatrixAt(n, m.makeTranslation(x, k - 12 + n < 0 ? -5 : LOG.tall - LOG.wide, (NEAR + FAR) / 2)); }
      this.logs.instanceMatrix.needsUpdate = true;
    }
    this.stand.position.x = Math.round(target.x / 8) * 8; this.fans.uniforms.centre.value = target.x; this.fans.uniforms.time.value = time; this.fans.position.x = -this.stand.position.x;
    const tens = Math.round(target.x / 5);
    if (this.tens !== tens) {
      this.tens = tens;
      this.boards.forEach((b, i) => {
        const value = (tens - 6 + i % 14) * 5, z = i < 14 ? FAR - 0.7 : NEAR + 0.75;
        b.position.set(value, (this.world.drawn || this.world.height)(value), z); b.scale.setScalar(i < 14 ? 0.62 : 0.4);
        b.visible = value >= 0;
        if (b.userData.value === value) return;
        b.userData.value = value;
        const { canvas, map } = b.userData, c = canvas.getContext('2d');
        c.clearRect(0, 0, 256, 128); c.fillStyle = '#f4f1e8'; c.beginPath(); c.roundRect(4, 4, 248, 120, 12); c.fill();
        c.fillStyle = '#17150f'; c.font = '750 78px "Archivo Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(value ? value + ' m' : 'START', 128, 68, 220);
        map.needsUpdate = true;
      });
    }
  }
}
