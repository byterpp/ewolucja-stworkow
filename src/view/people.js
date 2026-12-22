import * as THREE from 'three';
import { NOISE } from './noise.js';
import { SPREAD, shape } from './anatomy.js';
import { ARM, CHEST, COUNT, ELBOW, HAND, HEAD, PELVIS, SHOULDER, THIGH } from '../sim/person.js';

// Bones are three texels each: where and how turned; where the bone was at rest; how far it leans across the picture.
const MOST = 24, WARP = `
uniform sampler2D bonesNow, looks; attribute uvec4 bones; attribute vec3 weights;
vec3 warp(vec3 p, vec3 n, out vec3 bent) {
  vec3 at = vec3(0.0), turned = vec3(0.0); int own = int(bones.w);
  for (int i = 0; i < 3; i++) {
    float w = weights[i]; if (w < 0.002) continue;
    int b = int(bones[i]) * 3; vec4 now = texelFetch(bonesNow, ivec2(b, own), 0), rest = texelFetch(bonesNow, ivec2(b + 1, own), 0), lean = texelFetch(bonesNow, ivec2(b + 2, own), 0);
    float y = p.y - rest.y, x = (p.x + lean.x * p.z - rest.x) * lean.z, z = (p.z + rest.z - rest.w * y) * lean.z;
    at += w * vec3(now.x + now.z * x - now.w * y, now.y + now.w * x + now.z * y, z + lean.y);
    turned += w * vec3(now.z * n.x * lean.z - now.w * n.y, now.w * n.x * lean.z + now.z * n.y, n.z * lean.z);
  }
  bent = normalize(turned + vec3(1e-6)); return at;
}
`;
const LOOKS = 9, LIST = ['Skin', 'Shirt', 'Trim', 'Shorts', 'Shoes', 'Hair', 'Glove', 'Iris', 'More'];
const PASS = `varying vec3 vRest, vFace; varying vec4 vCuts; flat varying float vKind; ${LIST.map(n => `flat varying vec4 v${n};`).join(' ')}\n`;
const PAINT = `${PASS} uniform float time; ${NOISE}
float peopleHeight = 0.0, peopleRough = 0.6;
float cut(float v) { float w = fwidth(v) + 1e-5; return smoothstep(-w, w, v); }
vec3 paint() {
  float seed = vMore.x, shut = max(vMore.y, mod(time * 0.8 + seed * 9.0, 4.1) < 0.13 ? 1.0 : 0.0), wide = fwidth(vRest.x) + fwidth(vRest.y) + fwidth(vRest.z), near = smoothstep(0.012, 0.002, wide);
  vec3 skin = vSkin.rgb * (0.93 + 0.14 * cloud(vRest * 14.0 + seed * 30.0)); skin = mix(skin, skin * vec3(1.10, 0.82, 0.78), 0.35 * cloud(vRest * 7.0 + seed * 11.0));
  if (vKind > 1.5) {
    vec3 d = normalize(vFace); float lid = mix(0.50 - 0.25 * d.x * d.x, -0.5, shut), r = length(d.xy);
    if (d.y > lid || d.y < -0.52 + 0.3 * d.x * d.x) { peopleRough = 0.6; float edge = smoothstep(0.10, 0.0, d.y - lid) * step(lid, d.y); return mix(skin * 0.86, vec3(0.03, 0.02, 0.02), edge * 0.85); }
    peopleRough = 0.06; float iris = smoothstep(0.50, 0.46, r); vec3 c = mix(vec3(0.80, 0.77, 0.74), vIris.rgb * (0.6 + 0.8 * value3(vec3(atan(d.y, d.x) * 6.0, r * 8.0, seed))) * mix(1.0, 0.35, smoothstep(0.36, 0.48, r)), iris);
    return mix(c, vec3(0.005), smoothstep(0.215, 0.185, r)) * (0.55 + 0.45 * smoothstep(0.0, 0.35, lid - d.y));
  }
  peopleRough = 0.58; vec3 c = skin;
  if (vKind > 0.5) {
    vec3 f = vFace; float side = abs(f.z);
    c = mix(c, c * vec3(1.18, 0.74, 0.70), 0.35 * smoothstep(0.035, 0.0, length(f - vec3(0.062, -0.022, f.z)) + abs(side - 0.042)));
    float lips = smoothstep(0.0135, 0.008, abs(f.y + 0.058)) * smoothstep(0.030, 0.020, side) * step(0.055, f.x); c = mix(c, vec3(0.62, 0.24, 0.22) * (0.45 + 0.8 * vSkin.r), lips * 0.62);
    c *= 1.0 - 0.75 * smoothstep(0.0022, 0.0006, abs(f.y + 0.0583 - 0.10 * side * side * 10.0 * 0.1)) * smoothstep(0.027, 0.021, side) * step(0.055, f.x);
    float brow = smoothstep(0.0058, 0.0030, abs(f.y - 0.0245 + 5.0 * (side - 0.032) * (side - 0.032))) * smoothstep(0.010, 0.014, side) * smoothstep(0.055, 0.047, side) * step(0.045, f.x);
    float stubble = vMore.z * smoothstep(-0.028, -0.045, f.y + 0.25 * max(0.0, 0.045 - f.x) ) * smoothstep(-0.02, 0.005, f.x) * smoothstep(-0.115, -0.1, f.y);
    c = mix(c, vHair.rgb * 0.7, max(brow * 0.9, stubble * 0.62 * (1.0 - lips)));
    c *= 1.0 - 0.55 * smoothstep(0.0052, 0.0028, length(vec2(f.x - 0.092, side - 0.0078))) * smoothstep(-0.030, -0.036, f.y) * step(-0.044, f.y);
    float hair = cut(vCuts.w + 0.005 * (value3(f * vec3(120.0, 60.0, 120.0)) - 0.5));
    if (hair > 0.0) { float lock = value3(vec3(f.x * 60.0, f.y * 22.0, f.z * 170.0) + seed * 9.0); vec3 h = vHair.rgb * (0.55 + 0.9 * lock); c = mix(c, h, hair); peopleRough = mix(peopleRough, 0.42, hair); peopleHeight = hair * near * lock * 0.0022; }
    return c;
  }
  float shoe = cut(vCuts.z), shorts = cut(vCuts.y), shirt = cut(vCuts.x), glove = cut(vCuts.w), sock = cut(vCuts.z + 0.055) * (1.0 - shoe);
  float weave = value3(vRest * 420.0), fold = cloud(vec3(vRest.x * 9.0, vRest.y * 5.0, vRest.z * 9.0) + seed * 20.0);
  if (shirt > 0.0) { vec3 k = mix(vShirt.rgb, vTrim.rgb, max(smoothstep(0.011, 0.009, vCuts.x), smoothstep(0.020, 0.018, abs(vRest.y - vMore.w)))); c = mix(c, k * (0.78 + 0.4 * fold), shirt); }
  if (shorts > 0.0) { vec3 k = mix(vShorts.rgb, vTrim.rgb, max(smoothstep(0.012, 0.010, vCuts.y), smoothstep(0.016, 0.014, abs(vRest.x)) * step(0.12, abs(vRest.z)))); c = mix(c, k * (0.72 + 0.5 * fold), shorts); }
  float cloth = max(shirt, shorts); peopleRough = mix(peopleRough, 0.88, cloth); peopleHeight = cloth * (fold * 0.016 + near * weave * 0.0008);
  c = mix(c, vec3(0.86) * (0.85 + 0.2 * fold), sock);
  if (shoe > 0.0) { vec3 k = mix(vShoes.rgb, vec3(0.92), smoothstep(0.024, 0.021, vRest.y)); k = mix(k, vTrim.rgb, smoothstep(0.012, 0.009, abs(vRest.x * 0.55 + vRest.y - 0.062)) * step(0.024, vRest.y)); k = mix(k, vec3(0.08), smoothstep(0.006, 0.004, vRest.y)); c = mix(c, k, shoe); peopleRough = mix(peopleRough, 0.5, shoe); }
  if (glove > 0.0) { vec3 k = mix(vGlove.rgb, vec3(0.9), smoothstep(0.030, 0.034, vCuts.w) * 0.0 + smoothstep(0.020, 0.017, vCuts.w)); c = mix(c, k * (0.85 + 0.25 * fold), glove); peopleRough = mix(peopleRough, 0.3, glove); }
  return c;
}
`;
const table = (w, h, data) => Object.assign(new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType), { needsUpdate: true });
export const shapes = new WeakMap();  // genome -> body; champions keep theirs from one generation to the next

export class People {
  constructor(scene) {
    this.now = new Float32Array(COUNT * 3 * 4 * MOST); this.looks = new Float32Array(LOOKS * 4 * MOST); this.people = [];
    this.uniforms = { bonesNow: { value: table(COUNT * 3, MOST, this.now) }, looks: { value: table(LOOKS, MOST, this.looks) }, time: { value: 0 } };
    const flesh = new THREE.MeshPhysicalMaterial({ envMapIntensity: 0.9, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd9c8') });
    flesh.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = WARP + `attribute vec4 cuts, face;\n${PASS}` + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal; vec3 warped = warp(position, normal, objectNormal);')
        .replace('#include <begin_vertex>', `vec3 transformed = warped; vRest = position; vCuts = cuts; vFace = face.xyz; vKind = face.w; ${LIST.map((n, i) => `v${n} = texelFetch(looks, ivec2(${i}, int(bones.w)), 0);`).join(' ')}`);
      s.fragmentShader = PAINT + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = paint();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = peopleRough;')
        .replace('#include <normal_fragment_maps>', 'if (peopleHeight != 0.0) normal = bumped(-vViewPosition, normal, peopleHeight);')
        .replace('#include <emissivemap_fragment>', 'if (vKind < 1.5) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.45, 0.32) * 0.10 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5) + vec3(0.7, 0.12, 0.08) * vSkin.w * 0.10;');
    };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depth.onBeforeCompile = s => { Object.assign(s.uniforms, this.uniforms); s.vertexShader = WARP + s.vertexShader.replace('#include <begin_vertex>', 'vec3 unused; vec3 transformed = warp(position, vec3(0.0, 1.0, 0.0), unused);'); };
    this.mesh = Object.assign(new THREE.Mesh(new THREE.BufferGeometry(), flesh), { frustumCulled: false, castShadow: true, receiveShadow: true, customDepthMaterial: depth });
    scene.add(this.mesh);
  }

  /** people: { body, z, look, genome } */
  set(people) {
    this.people = people;
    const all = people.map(p => { if (!shapes.has(p.genome)) shapes.set(p.genome, shape(p.genome, p.look)); return shapes.get(p.genome); }), n = all.reduce((s, k) => s + k.count, 0), color = new THREE.Color();
    const sizes = { position: 3, normal: 3, weights: 3, cuts: 4, face: 4 }, out = Object.fromEntries(Object.entries(sizes).map(([k, w]) => [k, new Float32Array(w * n)])), bones = new Uint32Array(4 * n), index = new Uint32Array(all.reduce((s, k) => s + k.index.length, 0));
    let v = 0, f = 0;
    all.forEach((k, own) => {
      for (const name in sizes) out[name].set(k[name], sizes[name] * v);
      bones.set(k.bones, 4 * v); for (let i = 0; i < k.count; i++) bones[4 * (v + i) + 3] = own;
      for (let i = 0; i < k.index.length; i++) index[f++] = v + k.index[i];
      v += k.count;
      const { look: l, body } = people[own];
      [l.skin, l.shirt, l.trim, l.shorts, l.shoes, l.hair, l.glove, l.iris].forEach((c, i) => { color.set(c); this.looks.set([color.r, color.g, color.b, 0], 4 * (LOOKS * own + i)); });
      this.looks.set([l.seed, 0, l.beard, body.hip + body.size.pelvis + body.size.chest * 0.6], 4 * (LOOKS * own + 8));
    });
    const g = new THREE.BufferGeometry();
    for (const name in sizes) g.setAttribute(name, new THREE.BufferAttribute(out[name], sizes[name]));
    g.setAttribute('bones', new THREE.BufferAttribute(bones, 4)); g.setIndex(new THREE.BufferAttribute(index, 1));
    this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }

  update(time) {
    const { now, looks } = this;
    this.people.forEach(({ body: p, z, out, flash }, own) => {
      const s = p.side, flex = k => s * (p.a[ARM[k]] - p.a[CHEST]), twist = 0.22 * (Math.sin(Math.max(-1, Math.min(1.5, flex(0)))) - Math.sin(Math.max(-1, Math.min(1.5, flex(1)))));
      for (let b = 0; b < COUNT; b++) {
        const o = 4 * (3 * COUNT * own + 3 * b), [rx, ry] = p.rest[b], k = ARM.indexOf(b), h = HAND.indexOf(b), t = THIGH.indexOf(b);
        let c = 0, lean = 0, turn = b === CHEST || b === HEAD || k >= 0 || h >= 0 ? twist * (b === HEAD ? 0.4 : 1) : b === PELVIS || t >= 0 ? -0.3 * twist : 0;
        if (k >= 0 || h >= 0) {  // an arm that goes forward also goes in, towards the middle
          const q = k >= 0 ? k : h, sign = q ? -1 : 1, on = Math.max(0, Math.min(1, flex(q) / 1.3)), l = p.size.upper, u = -sign * (0.19 * on * on + SPREAD.upper * p.size.tall) / l, w = -sign * (0.10 * on + SPREAD.fore * p.size.tall) / p.size.fore;
          if (k >= 0) { lean = u; c = u * l / 2; } else { lean = w; c = u * l + w * (p.joints[ELBOW[q]].by); }
        }
        now[o] = p.x[b]; now[o + 1] = p.y[b]; now[o + 2] = Math.cos(p.a[b]); now[o + 3] = Math.sin(p.a[b]);
        now[o + 4] = rx; now[o + 5] = ry; now[o + 6] = c; now[o + 7] = lean;
        now[o + 8] = turn; now[o + 9] = z; now[o + 10] = s; now[o + 11] = 0;
      }
      looks[4 * (LOOKS * own + 8) + 1] = out?.() ? 1 : 0; looks[4 * LOOKS * own + 3] = flash?.() || 0;
    });
    this.uniforms.time.value = time; this.uniforms.bonesNow.value.needsUpdate = this.uniforms.looks.value.needsUpdate = true;
  }
}
