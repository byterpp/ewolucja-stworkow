import * as THREE from 'three';
import { NOISE } from './noise.js';
import { audience } from './crowd.js';
import { random } from '../sim/random.js';

/** A boxing ring in a dark hall. The floor of the ring is at height 0, the hall is below. */
export class Ring extends THREE.Group {
  constructor() {
    super();
    const add = (g, m, x = 0, y = 0, z = 0, shade = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shade; o.receiveShadow = true; this.add(o); return o; };
    const canvas = new THREE.MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.4 }), D = 3.35;
    canvas.onBeforeCompile = s => {
      s.vertexShader = 'varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      s.fragmentShader = `varying vec3 vAt; float h = 0.0;\n${NOISE}\n` + s.fragmentShader.replace('#include <color_fragment>', `
        vec3 p = vec3(vAt.x, 0.0, vAt.z); float r = length(p), dirt = cloud(p * 1.6), fine = value3(p * 260.0), w = fwidth(r);
        vec3 c = mix(vec3(0.60, 0.62, 0.64), vec3(0.50, 0.50, 0.50), dirt); c = mix(c, vec3(0.10, 0.20, 0.36), smoothstep(w, -w, abs(r - 1.18) - 0.035) * 0.9); c = mix(c, vec3(0.45, 0.06, 0.05), smoothstep(w, -w, r - 0.62) * 0.8 * smoothstep(-w, w, r - 0.30));
        float edge = max(abs(vAt.x), abs(vAt.z)); c = mix(c, vec3(0.08, 0.14, 0.26), smoothstep(2.98, 3.0, edge)); diffuseColor.rgb = c * (0.9 + 0.12 * fine); h = cloud(p * 3.0) * 0.02 + fine * 0.0006;`)
        .replace('#include <normal_fragment_maps>', 'normal = bumped(-vViewPosition, normal, h);');
    };
    add(new THREE.BoxGeometry(2 * D, 0.12, 2 * D), canvas, 0, -0.06, 0, false);
    const skirt = new THREE.MeshStandardMaterial({ color: '#101a30', roughness: 0.8 });
    add(new THREE.BoxGeometry(2 * D - 0.05, 1.0, 2 * D - 0.05), skirt, 0, -0.62, 0);
    const steel = new THREE.MeshStandardMaterial({ color: '#9aa1aa', metalness: 0.9, roughness: 0.3 }), R = 2.98, ropes = [['#b3261c', 0.42], ['#e9e6df', 0.82], ['#1d4f9c', 1.22]];
    for (const [x, z, c] of [[1, 1, '#e9e6df'], [-1, 1, '#1d4f9c'], [1, -1, '#b3261c'], [-1, -1, '#e9e6df']]) {
      add(new THREE.CylinderGeometry(0.055, 0.055, 2.35, 18), steel, x * (R + 0.16), 0.15, z * (R + 0.16));
      add(new THREE.CapsuleGeometry(0.1, 1.0, 6, 16), new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 }), x * (R + 0.05), 0.8, z * (R + 0.05));
    }
    this.front = [];
    for (const [c, y] of ropes) for (const [side, along] of [[-1, 'x'], [1, 'x'], [-1, 'z'], [1, 'z']]) {
      const points = Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1, sag = 0.02 * (1 - t * t); return along === 'x' ? new THREE.Vector3(t * R, y - sag, side * R) : new THREE.Vector3(side * R, y - sag, t * R); });
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, transparent: true }), rope = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.017, 8), m);
      if (along === 'x' && side === 1) { m.opacity = 0.45; rope.castShadow = false; }
    }
    const hall = new THREE.MeshStandardMaterial({ color: '#0b0c10', roughness: 0.95 });
    add(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), hall, 0, -1.12, 0, false);
    const seats = [], rnd = random(8), stand = new THREE.MeshStandardMaterial({ color: '#14161c', roughness: 0.9 });
    for (let r = 0; r < 13; r++) {
      const far = 5.6 + r * 0.92, y = -1.1 + Math.max(0, r - 2) * 0.42;
      for (const [dx, dz, turn] of [[0, -1, 0], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]]) {
        for (let u = -far; u <= far; u += 0.6) if (rnd() < 0.93) seats.push([dx ? dx * far : u + rnd() * 0.12, y, dz ? dz * far : u + rnd() * 0.12, turn + (rnd() - 0.5) * 0.4]);
        if (r > 2) add(new THREE.BoxGeometry(dx ? 0.94 : 2 * far, 0.42, dx ? 2 * far : 0.94), stand, dx * far, y - 0.21, dz * far, false);
      }
    }
    this.people = audience(seats, { dark: 0.55 }); this.add(this.people);
    // lamps above the ring and their light in the haze
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.9, 2.6) }), truss = new THREE.MeshStandardMaterial({ color: '#2a2d34', metalness: 0.7, roughness: 0.5 });
    for (const z of [-2.6, 2.6]) add(new THREE.BoxGeometry(7.4, 0.14, 0.14), truss, 0, 5.6, z, false);
    for (const x of [-3.6, 3.6]) add(new THREE.BoxGeometry(0.14, 0.14, 5.4), truss, x, 5.6, 0, false);
    const beam = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float vY; varying vec3 vN, vV; void main() { vY = uv.y; vN = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.0); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
      fragmentShader: 'varying float vY; varying vec3 vN, vV; void main() { float e = pow(abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(vec3(1.0, 0.94, 0.82) * 0.085 * e * vY * vY, 1.0); }' });
    for (const x of [-3, -1, 1, 3]) for (const z of [-2.6, 2.6]) {
      add(new THREE.CylinderGeometry(0.13, 0.17, 0.26, 16), truss, x, 5.45, z, false); add(new THREE.CircleGeometry(0.14, 20).rotateX(Math.PI / 2), lamp, x, 5.31, z, false);
      const cone = add(new THREE.CylinderGeometry(0.15, 1.25, 5.4, 28, 1, true), beam, x * 0.8, 2.6, z * 0.72, false); cone.rotation.set(z * 0.07, 0, x * 0.06); cone.receiveShadow = false;
    }
    // camera flashes in the seats
    const spots = seats.filter(() => rnd() < 0.09), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(spots.flatMap(([x, y, z]) => [x, y + 0.95, z])), 3)); g.setAttribute('own', new THREE.BufferAttribute(new Float32Array(spots.map(() => rnd())), 1));
    this.flashes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, joy: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float own; uniform float time, joy; varying float vOn; void main() { float t = fract(time * (0.10 + joy * 0.8) * (0.6 + own) + own * 17.0); vOn = smoothstep(0.025, 0.0, t); vec4 q = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 380.0 / -q.z * vOn; gl_Position = projectionMatrix * q; }',
      fragmentShader: 'varying float vOn; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * pow(max(0.0, 1.0 - r), 3.0) * vOn, 1.0); }' }));
    this.flashes.frustumCulled = false; this.add(this.flashes);
    this.key = new THREE.SpotLight('#fff3df', 190, 0, 0.62, 0.55, 2); this.key.position.set(1.6, 7.6, 3.4); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.012; this.key.shadow.radius = 2;
    const cool = new THREE.SpotLight('#9fc0ff', 120, 0, 0.7, 0.7, 2), warm = new THREE.SpotLight('#ffb27a', 90, 0, 0.7, 0.7, 2); cool.position.set(-5, 5.5, -4.5); warm.position.set(5, 5, -4);
    for (const l of [this.key, cool, warm]) { l.target.position.set(0, 0.6, 0); this.add(l, l.target); }
    // drops and dust where a blow lands
    this.sparks = Array.from({ length: 90 }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }));
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 6, 5), new THREE.MeshStandardMaterial({ color: '#e8f1f7', roughness: 0.1 }), 90); this.drops.frustumCulled = false; this.add(this.drops); this.nextSpark = 0; this.joy = 0;
  }
  hit(x, y, pain, side) {
    for (let i = 0; i < 6 + pain; i++) { const s = this.sparks[this.nextSpark++ % 90]; s.life = 1; s.p.set(x, y, 0); s.v.set(side * (0.6 + Math.random() * 2.2), 0.6 + Math.random() * 2, (Math.random() - 0.5) * 2).multiplyScalar(0.5 + pain / 22); }
    this.joy = Math.min(1, this.joy + pain / 26);
  }
  update(dt, time) {
    this.joy = Math.max(0, this.joy - dt * 0.35);
    for (const u of [this.people.uniforms, this.flashes.material.uniforms]) { u.time.value = time; u.joy.value = this.joy; }
    const m = new THREE.Matrix4();
    this.sparks.forEach((s, i) => { if (s.life > 0) { s.life -= dt * 1.6; s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt); if (s.p.y < 0.01) s.life = 0; } const k = Math.max(0, s.life); m.makeScale(k, k, k).setPosition(s.p); this.drops.setMatrixAt(i, m); });
    this.drops.instanceMatrix.needsUpdate = true;
  }
}
