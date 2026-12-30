// kit.js: ready-made parts for scenes. Everything is computed, no downloads. All take plain options and return three.js objects.
import { THREE, vec, rng, mix, clamp01 } from 'film/studio.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const C = (c) => new THREE.Color(c), U = (value) => ({ value });

// ---------- noise, once for shaders and once for JavaScript
export const NOISE = /* glsl */`
float hash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise3(p); p = mat3(0.0, 0.8, 0.6, -0.8, 0.36, -0.48, -0.6, -0.48, 0.64) * p * 2.03 + 7.1; a *= 0.5; } return s / 0.97; }`;
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y = 0, z = 0) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (v) => v * v * v * (v * (v * 6 - 15) + 10), a = s(x - i), b = s(y - j), c = s(z - k), L = (p, q, w) => p + (q - p) * w;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); };
/** layered noise, 0..1 */
export const fbm = (x, y = 0, z = 0, octaves = 5) => { let a = 0.5, s = 0, n = 0; for (let i = 0; i < octaves; i++) { s += a * noise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 17.3; y = y * 2.03 - 5.1; z = z * 2.03 + 9.7; } return s / n; };

// ---------- skies
const SKY = NOISE + /* glsl */`
uniform vec3 kZenith, kHorizon, kGround, kSunDir, kSunColor, kCloud, kShade; uniform float kClouds, kGlow, kDisc, kDrift, kScale;
vec3 skyAt(vec3 d, float detail) {
  float y = d.y, s = max(0.0, dot(d, kSunDir)); vec3 c = mix(kHorizon, kZenith, pow(clamp(y, 0.0, 1.0), 0.48)); c = mix(c, kGround, smoothstep(0.0, -0.12, y));
  c += kSunColor * kGlow * (0.55 * pow(s, 9.0) * (1.0 - 0.6 * clamp(y, 0.0, 1.0)) + 0.9 * pow(s, 90.0));
  if (kClouds > 0.0 && y > 0.005) {
    vec3 q = vec3(d.xz / (y + 0.14), kDrift * 0.05) * kScale; q.x += kDrift * 0.06; float m = fbm(q * 1.15) * 0.75 + 0.25 * fbm(q * 0.4 + 3.0), k = smoothstep(1.0 - kClouds, 1.28 - kClouds, m + 0.22) * smoothstep(0.005, 0.10, y);
    float lit = detail > 0.5 ? clamp((m - fbm((q + vec3(normalize(kSunDir.xz + 1e-4) * 0.16, 0.05)) * 1.15)) * 3.2 + 0.55, 0.0, 1.0) : 0.6; vec3 cl = mix(kShade, kCloud, lit) + kSunColor * kGlow * pow(s, 14.0) * 0.8 * (1.0 - k * 0.6); c = mix(c, cl, k * 0.94);
  }
  return c + kSunColor * kDisc * smoothstep(0.99985, 0.99992, dot(d, kSunDir)); }`;
export const SKIES = {
  day: { zenith: '#2f6fc4', horizon: '#b9d7ee', ground: '#6d7f8c', sunColor: '#fff1d6', cloud: '#ffffff', shade: '#8fa6bf', clouds: 0.5, glow: 0.5, disc: 30, sun: [0.4, 0.55, -0.6] },
  dawn: { zenith: '#3f5c9c', horizon: '#ffb98a', ground: '#5a4a56', sunColor: '#ffa45e', cloud: '#ffc9a4', shade: '#7a6a92', clouds: 0.5, glow: 0.9, disc: 26, sun: [0.15, 0.10, -1] },
  dusk: { zenith: '#1d2450', horizon: '#e0705a', ground: '#2a2230', sunColor: '#ff7a48', cloud: '#e88a78', shade: '#3b3560', clouds: 0.5, glow: 0.7, disc: 14, sun: [-0.3, 0.05, -1] },
  storm: { zenith: '#2c3540', horizon: '#76838c', ground: '#2c3236', sunColor: '#c4ccd2', cloud: '#8b979f', shade: '#333b44', clouds: 0.95, glow: 0.08, disc: 0, sun: [0.3, 0.6, -0.6] },
  night: { zenith: '#050a1c', horizon: '#16274a', ground: '#05070d', sunColor: '#9db8ff', cloud: '#22304f', shade: '#0a1020', clouds: 0.25, glow: 0.10, disc: 0, sun: [-0.4, 0.5, -0.8] },
};
/** sky('dawn', { clouds: 0.6 }) : give it to stage.backdrop(). Its .uniforms are what ocean() mirrors; move clouds with sky.drift(t). */
export function sky(mood = 'day', o = {}) {
  o = { ...SKIES[mood], scale: 1, ...o };
  const uniforms = { kZenith: U(C(o.zenith)), kHorizon: U(C(o.horizon)), kGround: U(C(o.ground)), kSunDir: U(vec(o.sun).normalize()), kSunColor: U(C(o.sunColor)), kCloud: U(C(o.cloud)), kShade: U(C(o.shade)), kClouds: U(o.clouds), kGlow: U(o.glow), kDisc: U(o.disc), kDrift: U(0), kScale: U(o.scale) };
  const m = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY + 'varying vec3 vD; void main() { gl_FragColor = vec4(skyAt(normalize(vD), 1.0), 1.0); }' }));
  m.renderOrder = -10; m.uniforms = uniforms; m.sunDir = uniforms.kSunDir.value; m.drift = (t) => { uniforms.kDrift.value = t; }; return m;
}
/** stars({ count, milkyWay, tilt }) : alone for deep space, or on top of sky('night'). upper: only above the horizon */
export function stars(stage, { count = 2600, milkyWay = 0.6, seed = 3, tilt = 0.6, size = 1, upper = false, tint = ['#2b3566', '#6d4a63', '#8f7f86'], power = 1 } = {}) {
  const g = new THREE.Group(), r = rng(seed), P = [], K = [], S = [], axis = vec(Math.sin(tilt), Math.cos(tilt), 0.25).normalize();
  for (let i = 0; i < count; i++) { const v = vec(); do { v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (v.lengthSq() > 1 || v.lengthSq() < 0.01); v.normalize(); if (i % 3 === 0) v.addScaledVector(axis, -v.dot(axis) * 0.8).normalize(); if (upper) v.y = Math.abs(v.y) + 0.02; P.push(...v.multiplyScalar(3000).toArray());
    const b = Math.pow(r(), 9), c = C('#ffffff').lerp(C(r() < 0.35 ? '#ffc796' : '#a9c4ff'), r() * 0.7); K.push(c.r, c.g, c.b); S.push((1.0 + 2.6 * b) * size, (0.22 + 3.2 * b) * power); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('tone', new THREE.Float32BufferAttribute(K, 3)); geo.setAttribute('look', new THREE.Float32BufferAttribute(S, 2));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: U(stage.height / 720) }, vertexShader: 'attribute vec3 tone; attribute vec2 look; uniform float uPx; varying vec3 vC; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); float s = max(1.6, look.x * 1.7 * uPx); gl_PointSize = s; vC = tone * look.y * min(1.0, look.x * 1.7 * uPx / s); }', fragmentShader: 'varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * pow(max(0.0, 1.0 - d), 1.6) * 1.8, 1.0); }' })); pts.renderOrder = -8; pts.frustumCulled = false;
  if (milkyWay > 0) { const b = new THREE.Mesh(new THREE.SphereGeometry(3500, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uAxis: U(axis), uA: U(C(tint[0])), uB: U(C(tint[1])), uC: U(C(tint[2])), uK: U(milkyWay * power), uSeed: U(seed) }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + 'uniform vec3 uAxis, uA, uB, uC; uniform float uK, uSeed; varying vec3 vD; void main() { vec3 d = normalize(vD); float h = dot(d, uAxis) + (fbm(d * 2.2 + uSeed) - 0.5) * 0.45, band = exp(-h * h * 9.0), n = fbm(d * 3.6 + uSeed * 2.0), dust = smoothstep(0.42, 0.66, fbm(d * 5.5 + 11.0 + uSeed)) * exp(-h * h * 60.0); vec3 c = uA * band * (0.25 + n * 0.8) + uB * band * smoothstep(0.42, 0.75, n) * 0.9 + uC * exp(-h * h * 38.0) * smoothstep(0.3, 0.7, n) * 0.9; gl_FragColor = vec4(c * uK * 0.42 * (1.0 - 0.82 * dust), 1.0); }' })); b.renderOrder = -9; g.add(b); }
  g.add(pts); return g;
}

// ---------- surfaces
const textures = {};
function grain(kind) {   // 256 x 256 tiling relief
  if (textures[kind]) return textures[kind]; const n = 256, d = new Uint8Array(n * n * 4), T = Math.PI * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = x / n * T, b = y / n * T, p = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)], F = (s, q = 0) => fbm(p[0] * s + q, p[1] * s + p[2] * s * 0.73, p[3] * s - q, 5); let v;
    if (kind === 'brushed') v = 0.5 + 0.5 * (noise(y * 0.9, 3) - 0.5) + 0.25 * (noise(y * 0.31, 9) - 0.5); else if (kind === 'foil') { const f = F(2.6), q = F(5.1, 4); v = Math.abs(f - 0.5) * 2.4 + Math.abs(q - 0.5) * 1.1; } else if (kind === 'wood') { const w = F(1.1) * 9 + x / n * 14; v = 0.5 + 0.35 * Math.sin(w * 2.2) * 0.6 + 0.3 * (F(9) - 0.5); } else if (kind === 'stone') v = F(2.2) * 0.65 + F(7, 3) * 0.35; else if (kind === 'fabric') v = 0.5 + 0.25 * Math.sin(x * T / 8) * Math.sin(y * T / 8) + 0.2 * (F(5) - 0.5); else v = 0.5 + 0.5 * (F(6) - 0.5);
    const i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = clamp01(v) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return textures[kind] = t;
}
const LOOKS = { paint: { roughness: 0.42, bump: 0.15 }, metal: { roughness: 0.32, metalness: 1, bump: 0.5, tex: 'brushed' }, polished: { roughness: 0.08, metalness: 1, bump: 0 }, foil: { roughness: 0.24, metalness: 1, bump: 5, tex: 'foil' }, stone: { roughness: 0.92, bump: 5, tex: 'stone' }, wood: { roughness: 0.62, bump: 1.2, tex: 'wood' }, fabric: { roughness: 0.95, bump: 1, tex: 'fabric', sheen: 0.6 }, clay: { roughness: 0.8, bump: 0.6 }, glass: { roughness: 0.03, bump: 0, transparent: true, opacity: 0.22, clearcoat: 1 }, ice: { roughness: 0.25, bump: 2, tex: 'stone', clearcoat: 0.6 } };
/** surface('foil', '#e0a040', { repeat: 3 }) : paint, metal, polished, foil, stone, wood, fabric, clay, glass, ice */
export function surface(kind = 'paint', color = '#ffffff', { repeat = 2, ...more } = {}) {
  const { bump, tex = 'plain', ...L } = LOOKS[kind] ?? LOOKS.paint, m = new THREE.MeshPhysicalMaterial({ color, ...L });
  if (bump) { const t = grain(tex).clone(); t.repeat.set(repeat, repeat); t.needsUpdate = true; m.bumpMap = t; m.bumpScale = bump; if (tex !== 'brushed') { m.roughnessMap = null; } }
  Object.assign(m, more); if (more.emissive) m.emissive = C(more.emissive); return m;
}
/** a thing that glows by itself; power above 1 blooms */
export const glowing = (color = '#ffd28a', power = 4) => new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(power) });
export const mesh = (geometry, material, at, { shadow = true, turn, scale } = {}) => { const m = new THREE.Mesh(geometry, material); if (at) m.position.set(...at); if (turn) m.rotation.set(...turn); if (scale) Array.isArray(scale) ? m.scale.set(...scale) : m.scale.setScalar(scale); m.castShadow = m.receiveShadow = shadow; return m; };
/** a round body from its outline: lathe([[radius, height], ...]) */
export const lathe = (outline, sides = 64) => new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), sides);
/** a pipe, cable or rail through points */
export const tube = (points, radius = 0.03, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => vec(p)), closed), points.length * 10, radius, 8, closed);

// ---------- nature
/** terrain({ size, height: (x, z) => y, color: (x, y, z, slope) => '#..' }) : also returns .heightAt for placing things */
export function terrain({ size = 60, detail = 220, height, color = () => '#5d6b45', material = {} } = {}) {
  const g = new THREE.PlaneGeometry(size, size, detail, detail).rotateX(-Math.PI / 2), p = g.attributes.position, K = []; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  for (let i = 0; i < p.count; i++) { const c = C(color(p.getX(i), p.getY(i), p.getZ(i), 1 - g.attributes.normal.getY(i))); K.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  const m = new THREE.Mesh(g, surface('stone', '#ffffff', { repeat: size / 4, vertexColors: true, bumpScale: 2, ...material })); m.castShadow = m.receiveShadow = true; m.heightAt = height; return m;
}
/** a boulder: every seed is another one */
export function rock(seed = 1, rough = 0.35) { const g = mergeVertices(new THREE.IcosahedronGeometry(1, 12).deleteAttribute('normal').deleteAttribute('uv')), p = g.attributes.position, v = vec(), uv = []; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + rough * (2.2 * (fbm(v.x * 1.3 + seed * 7.1, v.y * 1.3, v.z * 1.3) - 0.5) + 0.5 * (fbm(v.x * 5 + seed, v.y * 5, v.z * 5, 3) - 0.5)); uv.push(Math.atan2(v.z, v.x) / 6.283, v.y * 0.5); p.setXYZ(i, v.x * k, v.y * k * 0.8, v.z * k); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; }
const paintGeo = (g, a, b, y0, y1) => { const p = g.attributes.position, K = []; for (let i = 0; i < p.count; i++) { const c = C(a).lerp(C(b), clamp01((p.getY(i) - y0) / (y1 - y0))); K.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g; };
/** tree('pine' | 'round', seed) : one geometry, 1 unit tall, with its own colours; use { vertexColors: true } */
export function tree(kind = 'pine', seed = 1, leaf = kind === 'pine' ? ['#1d3a2a', '#3f6a45'] : ['#3b5c26', '#86a543']) {
  const r = rng(seed), parts = [paintGeo(new THREE.CylinderGeometry(0.012, 0.03, 0.5, 7).translate(0, 0.25, 0).toNonIndexed(), '#3a2b20', '#5a4433', 0, 0.5)];
  if (kind === 'pine') for (let i = 0; i < 7; i++) { const k = i / 6, g = new THREE.ConeGeometry(mix(0.24, 0.05, k), 0.26, 13, 2, true).toNonIndexed(), p = g.attributes.position; g.rotateY(r() * 6); for (let j = 0; j < p.count; j++) { const a = Math.atan2(p.getZ(j), p.getX(j)), w = 1 + 0.22 * Math.sin(a * 6 + i * 2.1) * (p.getY(j) < 0 ? 1 : 0.2); p.setX(j, p.getX(j) * w); p.setZ(j, p.getZ(j) * w); } g.translate((r() - 0.5) * 0.02, mix(0.24, 0.90, k), 0); g.computeVertexNormals(); parts.push(paintGeo(g, leaf[0], leaf[1], mix(0.1, 0.78, k), mix(0.4, 1.05, k))); }
  else for (let i = 0; i < 9; i++) { const a = i * 2.4, R = 0.17 * Math.sqrt(i / 8), y = 0.62 + (r() - 0.35) * 0.3, s = 0.15 + r() * 0.07, g = new THREE.IcosahedronGeometry(s, 3), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = 0.82 + 0.45 * noise(p.getX(j) * 22 + i, p.getY(j) * 22, p.getZ(j) * 22); p.setXYZ(j, p.getX(j) * k, p.getY(j) * k * 0.85, p.getZ(j) * k); } g.translate(Math.cos(a) * R, y, Math.sin(a) * R); g.computeVertexNormals(); parts.push(paintGeo(g, leaf[0], leaf[1], y - s, y + s)); }
  return mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
}
/** many copies: scatter(geometry, material, 300, (i, r) => ({ at: [x, y, z], size, turn }) or null to skip) */
export function scatter(geometry, material, count, place, seed = 5) { const r = rng(seed), m = new THREE.InstancedMesh(geometry, material, count), o = new THREE.Object3D(); let n = 0; for (let i = 0; i < count; i++) { const p = place(i, r); if (!p) continue; o.position.set(...p.at); o.rotation.set(...(Array.isArray(p.turn) ? p.turn : [0, p.turn ?? r() * 6.283, 0])); Array.isArray(p.size) ? o.scale.set(...p.size) : o.scale.setScalar(p.size ?? 1); o.updateMatrix(); m.setMatrixAt(n, o.matrix); if (p.color) m.setColorAt(n, C(p.color)); n++; } m.count = n; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
/** ocean(stage, skyMesh, { color, waves, y, lights: [{ at, color, power }] }) : open water that mirrors the sky */
export function ocean(stage, skyMesh, { color = '#0b3140', deep = '#041119', waves = 1, y = 0, size = 3000, speed = 1, lights = [], foam = 0 } = {}) {
  const n = 4, L = [...lights, ...Array(n).fill({ at: [0, 0, 0], color: '#000', power: 0 })].slice(0, n), g = new THREE.PlaneGeometry(2, 2, 260, 260).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), R = Math.max(Math.abs(x), Math.abs(z)), k = R < 1e-6 ? 0 : Math.pow(R, 4) / R; p.setX(i, x * k * size); p.setZ(i, z * k * size); }   // fine near the camera, coarse far away
  const mat = new THREE.ShaderMaterial({ uniforms: { ...skyMesh.uniforms, uT: U(0), uAt: U(vec()), uColor: U(C(color)), uDeep: U(C(deep)), uWaves: U(waves), uFoam: U(foam), uL: U(L.map((l) => vec(l.at))), uLC: U(L.map((l) => { const c = C(l.color).multiplyScalar(l.power); return vec(c.r, c.g, c.b); })) },
    vertexShader: 'uniform float uT, uWaves; uniform vec3 uAt; varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); w.xz += uAt.xz; vec2 q = w.xz; float f = 1.0 / (1.0 + dot(q - uAt.xz, q - uAt.xz) * 0.0002); w.y += uWaves * f * (0.16 * sin(q.x * 0.31 + q.y * 0.17 + uT * 0.9) + 0.11 * sin(q.y * 0.47 - q.x * 0.22 + uT * 1.15) + 0.05 * sin(q.x * 0.9 + q.y * 0.7 + uT * 1.7)); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: SKY + /* glsl */`uniform float uT, uWaves, uFoam; uniform vec3 uColor, uDeep, uL[4], uLC[4]; varying vec3 vW;
float wave(vec2 p) { float a = 0.0, k = 1.0, w = 0.55; for (int i = 0; i < 5; i++) { float n = noise3(vec3(p * k + float(i) * 4.7, uT * 0.42 * sqrt(k))); a += w * (1.0 - abs(n * 2.0 - 1.0)); p = mat2(0.80, 0.60, -0.60, 0.80) * p; p.x += uT * 0.16; k *= 1.95; w *= 0.47; } return a; }
void main() { vec3 V = cameraPosition - vW; float d = length(V); V /= d; float e = 0.02 + d * 0.0022, far = 1.0 / (1.0 + d * 0.012); vec2 p = vW.xz * 0.42; float h0 = wave(p), hx = wave(p + vec2(e, 0.0)), hz = wave(p + vec2(0.0, e)); vec3 N = normalize(vec3(-(hx - h0) / e * 0.34 * uWaves * far, 1.0, -(hz - h0) / e * 0.34 * uWaves * far));
  vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.004; R = normalize(R); float F = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(N, V)), 5.0); vec3 body = mix(uDeep, uColor, clamp(0.25 + 0.6 * h0, 0.0, 1.0)) * (0.35 + 0.65 * max(0.0, kSunDir.y + 0.35)); body += uColor * kSunColor * kGlow * 0.5 * pow(max(0.0, dot(-V, kSunDir)), 4.0) * h0;
  vec3 c = mix(body, min(skyAt(R, 0.0), vec3(3.0)), F); float s = max(0.0, dot(R, kSunDir)); c += kSunColor * (kGlow + 0.02 * kDisc) * (2.6 * pow(s, 420.0) + 0.35 * pow(s, 50.0));
  for (int i = 0; i < 4; i++) { vec3 l = uL[i] - vW; float q = length(l); l /= q; c += uLC[i] * (pow(max(0.0, dot(R, l)), 160.0) * 0.9 + 0.02 * max(0.0, dot(N, l))) / (1.0 + q * q * 0.004); }
  c = mix(c, vec3(0.8), uFoam * smoothstep(0.78, 0.96, h0) * far); vec3 hz2 = skyAt(normalize(vec3(-V.x, 0.012, -V.z)), 0.0); c = mix(c, hz2, 1.0 - exp(-d * 0.0011)); gl_FragColor = vec4(c, 1.0); }` });
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.frustumCulled = false; m.tick = (t, st) => { mat.uniforms.uT.value = t * speed; mat.uniforms.uAt.value.copy(st.lens.position); }; m.light = (i, at, col, power) => { mat.uniforms.uL.value[i].copy(vec(at)); const c = C(col).multiplyScalar(power); mat.uniforms.uLC.value[i].set(c.r, c.g, c.b); }; stage.track(m); stage.add(m); return m;
}
/** how high the ocean stands at x, z: put boats on it */
export const swell = (x, z, t, waves = 1) => waves * (0.16 * Math.sin(x * 0.31 + z * 0.17 + t * 0.9) + 0.11 * Math.sin(z * 0.47 - x * 0.22 + t * 1.15) + 0.05 * Math.sin(x * 0.9 + z * 0.7 + t * 1.7));

// ---------- space
/** planet(stage, { kind: 'earth' | 'gas' | 'rock' | 'lava' | 'ice', radius, colors, seed, air, cities }) : lit by stage.sun() ; turn it with .rotation.y */
export function planet(stage, { kind = 'earth', radius = 1, seed = 1, colors, air, airPower = 1, cities = 0, spot = 0 } = {}) {
  const K = { earth: ['#0b2f5e', '#3f6b3a', '#a58a5a', '#ffffff'], gas: ['#e9d6b4', '#b9774a', '#8a4f34', '#f6ecd9'], rock: ['#6f6a66', '#8d8781', '#4a4644', '#a39c94'], lava: ['#1c1412', '#3a2620', '#ff5a1a', '#ffb347'], ice: ['#9cc3d8', '#dbeaf2', '#6b97b5', '#ffffff'] }, k = colors ?? K[kind], kinds = ['earth', 'gas', 'rock', 'lava', 'ice'], g = new THREE.Group();
  const uniforms = { uSun: U(stage.sunFrom), uK: U(kinds.indexOf(kind)), uA: U(C(k[0])), uB: U(C(k[1])), uC: U(C(k[2])), uD: U(C(k[3])), uSeed: U(seed * 3.7), uCity: U(cities), uAir: U(C(air ?? (kind === 'earth' ? '#5a9cff' : '#000000'))), uAirK: U(airPower), uSpot: U(spot), uT: U(0) };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 64), new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec3 vP, vN, vW; void main() { vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: NOISE + /* glsl */`
uniform vec3 uSun, uA, uB, uC, uD, uAir; uniform float uK, uSeed, uCity, uAirK, uSpot, uT; varying vec3 vP, vN, vW;
float ground(vec3 p) { return uK < 0.5 ? fbm(p * 2.1 + uSeed) : uK < 1.5 ? 0.0 : uK < 2.5 ? fbm(p * 5.0 + uSeed) * 0.7 + 0.3 * abs(fbm(p * 13.0) - 0.5) * 2.0 : fbm(p * 4.0 + uSeed); }
void main() { vec3 p = vP, N = normalize(vN), V = normalize(cameraPosition - vW), c, glow = vec3(0.0); float shine = 0.0, h = ground(p);
  if (uK < 0.5) { float land = smoothstep(0.525, 0.54, h), cold = smoothstep(0.78, 0.92, abs(p.y) + (h - 0.5) * 0.4), dry = smoothstep(0.40, 0.62, fbm(p * 3.3 + 9.0 + uSeed)); c = mix(uA * (0.7 + 0.9 * smoothstep(0.42, 0.53, h)), mix(uB, uC, dry) * (0.65 + 0.8 * fbm(p * 18.0)), land); c = mix(c, uD, cold); shine = (1.0 - land) * (1.0 - cold);
    vec3 q = p * 2.6 + vec3(uT * 0.01, 0.0, 0.0); float cl = smoothstep(0.50, 0.74, fbm(q + 0.9 * fbm(q * 1.7 + 4.0) + uSeed)); c = mix(c, vec3(0.95), cl * 0.92); shine *= 1.0 - cl;
    if (uCity > 0.0) { float t = smoothstep(0.50, 0.74, fbm(p * 7.0 + 21.0)) * smoothstep(0.62, 0.90, noise3(p * 95.0)) * land * (1.0 - cold); glow = vec3(1.0, 0.62, 0.26) * t * uCity * 3.0 * (1.0 - 0.8 * cl); } }
  else if (uK < 1.5) { float w = fbm(vec3(p.x * 2.0, p.y * 9.0, p.z * 2.0) + uSeed), y = p.y * 7.5 + (w - 0.5) * 0.9 + 0.35 * (fbm(vec3(p.xz * 7.0, p.y * 22.0) + uT * 0.02) - 0.5); vec3 s0 = vec3(0.62, -0.36, 0.70); vec3 sd = p - normalize(s0); sd.y *= 1.9; float r = length(sd) / 0.24, storm = uSpot * smoothstep(1.05, 0.75, r); y += uSpot * exp(-r * r * 0.8) * 0.8;
    float b = 0.5 + 0.5 * sin(y * 2.1 + uSeed), f = 0.5 + 0.5 * sin(y * 5.3 + 1.7); c = mix(uA, uB, smoothstep(0.35, 0.8, b)); c = mix(c, uC, 0.55 * smoothstep(0.75, 1.0, b * 0.7 + f * 0.4)); c = mix(c, uD, 0.6 * smoothstep(0.55, 0.0, b)); c *= 0.86 + 0.28 * fbm(vec3(p.x * 9.0, p.y * 40.0, p.z * 9.0)); c = mix(c, mix(vec3(0.72, 0.25, 0.12), vec3(0.90, 0.50, 0.30), smoothstep(0.0, 1.0, r) * fbm(vec3(sd.xy * 22.0, r * 5.0))), storm); }
  else if (uK < 2.5) { c = mix(uC, uA, smoothstep(0.3, 0.5, h)); c = mix(c, uB, smoothstep(0.5, 0.62, h)); c = mix(c, uD, 0.5 * smoothstep(0.6, 0.8, fbm(p * 2.0 + 5.0))); }
  else if (uK < 3.5) { c = mix(uA, uB, h); float cr = 1.0 - smoothstep(0.0, 0.055, abs(fbm(p * 3.2 + uSeed) - 0.5)); glow = mix(uC, uD, cr) * cr * cr * 2.6 * smoothstep(0.35, 0.6, fbm(p * 2.0 + uSeed)); }
  else { c = mix(uA, uB, smoothstep(0.35, 0.65, h)); float cr = 1.0 - smoothstep(0.0, 0.03, abs(fbm(p * 4.0 + 8.0) - 0.5)); c = mix(c, uC, cr * 0.7); shine = 0.3; }
  if (uK > 1.5) { vec3 t = normalize(cross(N, vec3(0.0, 1.0, 0.02))), q = cross(N, t); float e = 0.006; N = normalize(N - 0.05 / e * (t * (ground(p + t * e) - h) + q * (ground(p + q * e) - h))); }
  float d = dot(N, uSun), day = smoothstep(-0.06, 0.22, d) * max(0.0, d * 0.85 + 0.15), rim = pow(1.0 - max(0.0, dot(normalize(vN), V)), 3.0); vec3 o = c * day * 1.15 + c * 0.006; o += shine * vec3(1.0, 0.92, 0.78) * pow(max(0.0, dot(reflect(-uSun, N), V)), 38.0) * 1.3; o += glow * (uK < 0.5 ? smoothstep(0.08, -0.12, d) : 1.0); o = mix(o, uAir * (0.12 + 1.5 * smoothstep(-0.25, 0.6, d)) * smoothstep(-0.35, 0.2, d), rim * 0.75 * uAirK * step(0.001, dot(uAir, vec3(1.0)))); gl_FragColor = vec4(o, 1.0); }` })); g.add(ball);
  if (uniforms.uAir.value.getHex()) g.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 96, 48), new THREE.ShaderMaterial({ uniforms, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 vN, vW; void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'uniform vec3 uSun, uAir; uniform float uAirK; varying vec3 vN, vW; void main() { float k = max(0.0, -dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(uAir * uAirK * pow(k * 3.3, 3.2) * 0.9 * smoothstep(-0.35, 0.5, dot(normalize(vN), uSun)), 1.0); }' })));
  g.ball = ball; g.tick = (t) => { uniforms.uT.value = t; }; stage.track(g); return g;
}
/** rings around a planet; tilt the group that holds both */
export function rings(stage, { inner = 1.3, outer = 2.3, colors = ['#d8c6a4', '#8f7c62'], seed = 2, planetRadius = 1 } = {}) {
  const g = new THREE.RingGeometry(inner, outer, 256, 1).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uSun: U(stage.sunFrom), uA: U(C(colors[0])), uB: U(C(colors[1])), uR: U(new THREE.Vector3(inner, outer, planetRadius)), uSeed: U(seed), uC: U(vec()) }, vertexShader: 'varying vec3 vP, vW; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: NOISE + 'uniform vec3 uSun, uA, uB, uR, uC; uniform float uSeed; varying vec3 vP, vW; void main() { float r = length(vP.xz), k = (r - uR.x) / (uR.y - uR.x), n = noise3(vec3(k * 26.0, uSeed, 0.0)) * 0.6 + noise3(vec3(k * 110.0, uSeed, 4.0)) * 0.4, a = smoothstep(0.0, 0.03, k) * smoothstep(1.0, 0.97, k) * (0.35 + 0.75 * n) * (1.0 - 0.92 * smoothstep(0.02, 0.0, abs(k - 0.66) - 0.022)); vec3 q = vW - uC; float s = dot(q, uSun), shade = s < 0.0 ? smoothstep(0.96, 1.04, length(q - uSun * s) / uR.z) : 1.0; gl_FragColor = vec4(mix(uB, uA, n) * (0.03 + 1.15 * shade), a); }' })); m.tick = () => { m.getWorldPosition(m.material.uniforms.uC.value); }; stage.track(m); return m;
}

// ---------- air and light
/** puffs(stage, { count, at: (k, r) => ({ at, size, alpha }) at each moment }) : smoke, steam, dust, snow, clouds. at(i, t, rnd) returns null when that puff is not there */
export function puffs(stage, { count = 120, at, color = '#d8dde4', shade = '#6a7488', soft = 1, light = 1, glow = 0, seed = 8 } = {}) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(count * 3), S = new Float32Array(count * 4), R = Array.from({ length: count }, (_, i) => { const r = rng(seed * 131 + i + 1); r(); r(); return [r(), r(), r(), r(), r(), r()]; }); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('look', new THREE.BufferAttribute(S, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: U(C(color)), uB: U(C(shade)), uPx: U(stage.height / 2), uSun: U(stage.sunFrom), uSoft: U(soft), uLight: U(light), uGlow: U(glow) }, vertexShader: 'attribute vec4 look; uniform float uPx; uniform vec3 uSun; varying vec3 vL; varying vec3 vK; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = min(1000.0, look.x * 2.7 * projectionMatrix[1][1] * uPx / max(0.05, -v.z)); vL = normalize(mat3(viewMatrix) * uSun); vK = look.yzw; }',
    fragmentShader: NOISE + 'uniform vec3 uA, uB; uniform float uSoft, uLight, uGlow; varying vec3 vL, vK; void main() { vec2 q = (gl_PointCoord * 2.0 - 1.0) * 1.35; q.y = -q.y; float r2 = dot(q, q), n = fbm(vec3(q * 1.7 + vK.y * 40.0, vK.z * 0.6)); r2 += (n - 0.5) * 1.1 * uSoft; if (r2 > 1.0) discard; float a = pow(1.0 - max(0.0, r2), 1.0 + 0.6 * uSoft); vec3 N = normalize(vec3(q + (n - 0.5) * 0.9, sqrt(max(0.05, 1.0 - min(1.0, r2))))); float d = 0.5 + 0.5 * dot(N, vL); gl_FragColor = vec4(mix(uB, uA, smoothstep(0.1, 0.95, d)) * uLight + uA * uGlow, a * vK.x); }' })); m.frustumCulled = false;
  m.tick = (t, st) => { const L = []; for (let i = 0; i < count; i++) { const p = at(i, t, R[i]); if (p && p.alpha > 0.002 && p.size > 0) L.push([vec(p.at), p, i]); } const o = st.lens.position; for (const l of L) l[3] = l[0].distanceToSquared(o); L.sort((a, b) => b[3] - a[3]); L.forEach(([v, p, i], j) => { v.toArray(P, j * 3); S.set([p.size, p.alpha, R[i][5], t], j * 4); }); g.setDrawRange(0, L.length); g.attributes.position.needsUpdate = g.attributes.look.needsUpdate = true; }; stage.track(m); stage.add(m); return m;
}
let dot; const dotTexture = () => { if (dot) return dot; const n = 128, d = new Float32Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 63.5, y - 63.5) / 63.5, v = Math.pow(Math.max(0, 1 - r), 2.6) + 0.6 * Math.exp(-r * r * 90) * (r < 1), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 1; } dot = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.FloatType); dot.minFilter = dot.magFilter = THREE.LinearFilter; dot.needsUpdate = true; return dot; };
/** a soft halo around a light; change .material.opacity over time */
export const halo = (color = '#ffc27a', size = 2, at = [0, 0, 0], power = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: C(color).multiplyScalar(power), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(size); s.position.set(...at); return s; };
/** a shaft of light: starts at the origin and points along +z; turn its .rotation */
export function beam({ length = 30, start = 0.2, end = 3, color = '#ffe2ae', power = 0.5 } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(end, start, length, 64, 1, true).translate(0, length / 2, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: U(C(color)), uK: U(power), uL: U(length) }, vertexShader: 'varying vec3 vN, vW; varying float vZ; void main() { vZ = position.z; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: NOISE + 'uniform vec3 uC; uniform float uK, uL; varying vec3 vN, vW; varying float vZ; void main() { float z = vZ / uL, e = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(uC * uK * pow(e, 2.2) * pow(1.0 - z, 1.7) * (0.8 + 0.4 * noise3(vW * 0.35)), 1.0); }' })); m.frustumCulled = false; m.power = (k) => { m.material.uniforms.uK.value = k; }; return m;
}
