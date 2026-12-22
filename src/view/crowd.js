import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from '../sim/random.js';

/** People in the seats: one simple figure drawn many times. `seats`: [x, y, z, turn]; `loop`: length after which the row repeats along x. */
export function audience(seats, { loop = 0, dark = 1, seed = 3 } = {}) {
  const rnd = random(seed), paint = (g, a) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('zone', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(a), 1)); return g; };
  const body = mergeGeometries([paint(new THREE.CapsuleGeometry(0.15, 0.24, 6, 12).scale(1.12, 1, 0.72).translate(0, 0.42, 0), 0), paint(new THREE.CapsuleGeometry(0.085, 0.2, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.62, -0.01), 0), paint(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 8).translate(0, 0.72, 0), 1), ...[-0.09, 0.09].flatMap(x => [paint(new THREE.CapsuleGeometry(0.075, 0.26, 3, 8).rotateX(Math.PI / 2).translate(x, 0.26, 0.17), 4), paint(new THREE.CapsuleGeometry(0.055, 0.2, 3, 8).translate(x, 0.12, 0.33), 4)]), paint(new THREE.SphereGeometry(0.105, 12, 10).scale(0.92, 1.12, 1).translate(0, 0.82, 0.01), 1), paint(new THREE.SphereGeometry(0.112, 10, 8).scale(0.95, 0.9, 1).translate(0, 0.865, -0.022), 2),
    paint(new THREE.CapsuleGeometry(0.05, 0.36, 3, 6).rotateX(0.5).translate(0.24, 0.42, 0.06), 3), paint(new THREE.CapsuleGeometry(0.05, 0.36, 3, 6).rotateX(0.5).translate(-0.24, 0.42, 0.06), 3)]);
  const g = new THREE.InstancedBufferGeometry(), n = seats.length, put = new Float32Array(4 * n), look = new Float32Array(4 * n);
  for (const k of ['position', 'normal', 'zone']) g.setAttribute(k, body.getAttribute(k));
  seats.forEach((s, i) => { put.set(s, 4 * i); look.set([rnd(), rnd(), rnd(), rnd()], 4 * i); });
  g.setAttribute('put', new THREE.InstancedBufferAttribute(put, 4)); g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4)); g.instanceCount = n;
  const uniforms = { time: { value: 0 }, centre: { value: 0 }, joy: { value: 0 } }, m = new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.6 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = 'attribute vec4 put, look; attribute float zone; uniform float time, centre, joy; varying vec4 vLook; varying float vZone;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'float ca = cos(put.w), sa = sin(put.w); vec3 objectNormal = vec3(normal.x * ca + normal.z * sa, normal.y, normal.z * ca - normal.x * sa);')
      .replace('#include <begin_vertex>', `vec3 q = position; float lift = max(0.0, sin(time * (5.0 + 3.0 * look.x) + look.y * 40.0)) * (0.02 + joy * 0.22) * step(0.35, look.z + joy * 0.5);
        if (zone > 2.5 && zone < 3.5) { float up = joy * step(0.4, look.w); q.y = mix(q.y, 1.38 - q.y, up); q.x *= 1.0 + 0.15 * up; } q.y += lift; q *= 0.94 + 0.14 * look.x;
        vec3 at = put.xyz; ${loop ? `at.x = mod(at.x - centre + ${(loop / 2).toFixed(1)}, ${loop.toFixed(1)}) - ${(loop / 2).toFixed(1)} + centre;` : ''}
        vec3 transformed = vec3(q.x * ca + q.z * sa, q.y, q.z * ca - q.x * sa) + at; vLook = look; vZone = zone;`);
    s.fragmentShader = 'varying vec4 vLook; varying float vZone;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      vec3 skin = mix(vec3(0.78, 0.52, 0.38), vec3(0.20, 0.10, 0.06), vLook.x * vLook.x), hair = mix(vec3(0.03, 0.02, 0.015), vec3(0.35, 0.2, 0.08), vLook.y * vLook.y);
      vec3 wear = vLook.z < 0.24 ? vec3(0.42, 0.40, 0.37) : vLook.z < 0.45 ? vec3(0.045, 0.06, 0.10) : vLook.z < 0.56 ? vec3(0.27, 0.05, 0.04) : vLook.z < 0.70 ? vec3(0.08, 0.14, 0.24) : vLook.z < 0.86 ? vec3(0.075, 0.075, 0.08) : vLook.z < 0.94 ? vec3(0.10, 0.15, 0.09) : vec3(0.42, 0.29, 0.09);
      if (vZone > 3.5) wear = vLook.y < 0.5 ? vec3(0.03, 0.045, 0.08) : vec3(0.07, 0.065, 0.06);
      diffuseColor.rgb = (vZone < 0.5 || vZone > 2.5 ? wear * (0.7 + 0.6 * vLook.w) : vZone < 1.5 ? skin : hair) * ${dark.toFixed(2)};`);
  };
  return Object.assign(new THREE.Mesh(g, m), { frustumCulled: false, uniforms });
}
