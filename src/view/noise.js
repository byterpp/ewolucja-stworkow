export const NOISE = `
vec3 hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float value3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i).x, hash3(i + vec3(1, 0, 0)).x, f.x), mix(hash3(i + vec3(0, 1, 0)).x, hash3(i + vec3(1, 1, 0)).x, f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)).x, hash3(i + vec3(1, 0, 1)).x, f.x), mix(hash3(i + vec3(0, 1, 1)).x, hash3(i + vec3(1, 1, 1)).x, f.x), f.y), f.z);
}
float cloud(vec3 p) { return value3(p) * 0.55 + value3(p * 2.1 + 7.0) * 0.29 + value3(p * 4.3 + 3.0) * 0.16; }
vec3 cells(vec3 p) {  // distance to the nearest centre, to the second one, and a random number of the cell
  vec3 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z), h = hash3(i + g), r = g + 0.15 + 0.7 * h - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; id = h.y; } else if (d < b) b = d;
  }
  return vec3(sqrt(a), sqrt(b), id);
}
vec3 bumped(vec3 at, vec3 n, float h) {
  vec3 sx = dFdx(at), sy = dFdy(at), r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1);
  return normalize(abs(d) * n - sign(d) * (clamp(dFdx(h), -0.03, 0.03) * r1 + clamp(dFdy(h), -0.03, 0.03) * r2));
}
`;
