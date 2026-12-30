// Every shot is a function: build things once, then return { update(t, u), camera(t, u), grade }.
// t = seconds in the shot, u = 0..1 through the shot. Everything must depend on t only.
import { THREE, vec, mix, ramp, settle, rng } from 'film/studio.js';
import * as kit from 'film/kit.js';

const island = (x, z) => { const d = Math.hypot(x, z * 1.25), n = kit.fbm(x * 0.16 + 9, z * 0.16, 2); return (1 - Math.pow(d / 13, 1.6)) * 3.4 + (n - 0.5) * 4.2 * Math.min(1, d / 4) - 0.4; };

function lighthouse(stage) {
  const g = new THREE.Group(), white = kit.surface('paint', '#efe9dd', { repeat: 4 }), red = kit.surface('paint', '#a8322a', { repeat: 4 }), iron = kit.surface('metal', '#3a3d42');
  const r = (y) => 1.15 - 0.42 * Math.pow(y / 8, 0.8);
  for (let i = 0; i < 5; i++) g.add(kit.mesh(kit.lathe(Array.from({ length: 9 }, (_, k) => { const y = i * 1.6 + k * 0.2; return [r(y), y]; })), i % 2 ? red : white));
  g.add(kit.mesh(kit.lathe([[0.7, 8], [1.12, 8.05], [1.15, 8.18], [0.6, 8.2]]), iron), kit.mesh(kit.lathe([[0.72, 9.55], [0.80, 9.6], [0.5, 9.95], [0.1, 10.2], [0.06, 10.6], [0, 10.62]]), red));
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; g.add(kit.mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), iron, [Math.cos(a) * 1.08, 8.42, Math.sin(a) * 1.08])); if (i % 2) g.add(kit.mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), iron, [Math.cos(a) * 0.66, 8.88, Math.sin(a) * 0.66])); }
  g.add(kit.mesh(new THREE.TorusGeometry(1.08, 0.02, 8, 64).rotateX(Math.PI / 2), iron, [0, 8.67, 0]));
  for (const [y, a] of [[2.2, 0.5], [4.6, 0.9], [6.6, 0.3]]) { const w = kit.mesh(new THREE.BoxGeometry(0.26, 0.42, 0.1), kit.glowing('#ffb860', 1.6), [Math.sin(a) * r(y), y, Math.cos(a) * r(y)], { turn: [0, a, 0], shadow: false }); g.add(w); }
  const flame = kit.mesh(new THREE.SphereGeometry(0.2, 24, 16), kit.glowing('#ffdf9e', 9), [0, 8.85, 0], { shadow: false }), glow = kit.halo('#ffbf70', 6, [0, 8.85, 0], 0.9); g.add(flame, glow);
  stage.add(g); g.glow = glow; return g;
}
function rocks(stage) {
  stage.add(kit.terrain({ size: 34, detail: 260, height: island, color: (x, y, z, s) => y < 0.35 ? '#2b2a2a' : s > 0.30 ? '#5b5650' : '#56603c' }));
  const m = kit.surface('stone', '#4a4643'); for (let s = 0; s < 3; s++) stage.add(kit.scatter(kit.rock(s + 1), m, 26, (i, r) => { const a = r() * 6.283, d = 8.5 + r() * 3.5, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8; return { at: [x, Math.max(-0.25, island(x, z)), z], size: 0.3 + r() * r() * 1.1 }; }, s + 40));
}

export function night(stage, { seconds }) {
  const s = kit.sky('night', { clouds: 0.35 }); stage.backdrop(s, 0.5); stage.far.add(kit.stars(stage, { upper: true, milkyWay: 0.5 }));
  stage.sun({ from: [-0.5, 0.6, 0.35], color: '#8fb0ff', power: 0.9, reach: 14 }); stage.fill({ sky: '#4a6bb0', ground: '#0a0c12', power: 0.25 });
  rocks(stage); const house = lighthouse(stage); house.position.y = island(0, 0) - 0.3; const top = house.position.y + 8.85;
  const sea = kit.ocean(stage, s, { color: '#0a2a3c', waves: 1.1, lights: [{ at: [0, top, 0], color: '#ffc070', power: 3 }] }), a = kit.beam({ length: 70, start: 0.25, end: 5, power: 0.55 }), b = kit.beam({ length: 70, start: 0.25, end: 5, power: 0.55 }); a.position.y = b.position.y = top; stage.add(a, b); stage.lamp({ at: [0, top - 0.6, 1.6], color: '#ffb35c', power: 14 });
  return {
    update(t) { const w = 0.55 * t + 0.35; a.rotation.y = w; b.rotation.y = w + Math.PI; s.drift(t); },
    camera: (t, u) => ({ from: mix([-17, 1.7, 25], [-10, 3.0, 21], settle(u * 0.8)), at: [3.5, 6.4, 0], fov: 46 }),
    grade: { exposure: 1.5, bloom: 0.45, warmth: 0.05, vignette: 0.5 },
  };
}

export function lens(stage, { seconds, lines }) {
  stage.backdrop(kit.sky('night'), 0.9); stage.fill({ sky: '#54709c', ground: '#20140a', power: 0.4 }); stage.sun({ from: [-0.6, 0.5, 0.6], color: '#86a8ff', power: 1.2, reach: 3 });
  const brass = kit.surface('metal', '#c08a3c'), glass = kit.surface('glass', '#ffe9c4', { opacity: 0.16, side: THREE.DoubleSide }), g = stage.add(new THREE.Group());
  for (let i = -6; i <= 6; i++) { const y = i * 0.145, R = 0.62 * Math.cos(i * 0.14); g.add(kit.mesh(kit.lathe([[R - 0.05, y - 0.06], [R + 0.05, y - 0.03], [R + 0.03, y + 0.05], [R - 0.05, y + 0.06]], 96), glass, null, { shadow: false })); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.add(kit.mesh(kit.tube(Array.from({ length: 9 }, (_, k) => { const q = (k - 4) * 0.215, R = 0.70 * Math.cos(q); return [Math.cos(a) * R, q * 1.06, Math.sin(a) * R]; }), 0.016), brass)); }
  stage.add(kit.mesh(kit.lathe([[0, -1.3], [0.55, -1.3], [0.58, -1.2], [0.3, -1.12], [0.26, -0.98], [0.5, -0.94], [0.5, -0.9], [0, -0.9]], 96), brass), kit.mesh(kit.lathe([[0, 0.98], [0.42, 0.93], [0.44, 0.9], [0, 0.9]], 96), brass));
  const flame = stage.add(kit.mesh(kit.lathe([[0.001, -0.22], [0.075, -0.12], [0.085, -0.02], [0.05, 0.12], [0.001, 0.30]], 32), kit.glowing('#ffc468', 7), null, { shadow: false })), glow = stage.add(kit.halo('#ffa948', 2.6, [0, 0, 0], 0.7)), lamp = stage.lamp({ at: [0, 0.05, 0], color: '#ffae55', power: 5 });
  const dust = rng(3), D = Array.from({ length: 40 }, () => [dust() * 3 - 1.5, dust() * 2.4 - 1.2, dust() * 2.4 - 0.6, dust() * 6]); const motes = D.map((d) => stage.add(kit.halo('#ffd9a0', 0.075, d, 0.22)));
  return {
    update(t) { const f = 1 + 0.06 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 14.7 + 1); flame.scale.set(1, f, 1); glow.material.opacity = 0.75 + 0.25 * f; lamp.power = 60 * f; g.rotation.y = t * 0.22; motes.forEach((m, i) => { const d = D[i]; m.position.set(d[0] + 0.12 * Math.sin(t * 0.3 + d[3]), d[1] + 0.05 * t, d[2] + 0.1 * Math.cos(t * 0.24 + d[3])); }); },
    camera: (t, u) => ({ from: mix([1.5, 0.5, 2.6], [-0.9, 0.15, 2.0], ramp(-0.15, 1.1, u)), at: [0, -0.04, 0], fov: 38, focus: [0, 0, 0.45], aperture: 0.035 }),
    grade: { exposure: 1.15, bloom: 0.4, warmth: 0.3, vignette: 0.6 },
  };
}

export function dawn(stage, { seconds }) {
  const s = kit.sky('dawn', { sun: [0.42, 0.11, -1], clouds: 0.55 }); stage.backdrop(s, 0.8); stage.sun({ from: [0.42, 0.16, -1], color: '#ffb27a', power: 3.2, reach: 16 }); stage.fill({ sky: '#a9b6e0', ground: '#4a4048', power: 0.7 });
  rocks(stage); lighthouse(stage).position.y = island(0, 0) - 0.3; kit.ocean(stage, s, { color: '#1b4a5c', waves: 0.8 });
  const hull = () => { const g = new THREE.Group(), L = 26, W = 10, P = [], I = []; for (let i = 0; i <= L; i++) for (let j = 0; j <= W; j++) { const u = i / L * 2 - 1, v = j / W * 2 - 1, b = 0.42 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.6); P.push(u * 1.5, 0.42 * Math.pow(Math.abs(v), 2.4) + 0.16 * u * u - 0.12, v * b); } for (let i = 0; i < L; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j, b = a + W + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); h.setIndex(I); h.computeVertexNormals(); g.add(kit.mesh(h, new THREE.MeshStandardMaterial({ color: '#7a3b28', roughness: 0.6, side: THREE.DoubleSide })), kit.mesh(new THREE.CylinderGeometry(0.02, 0.03, 2.3, 8), kit.surface('wood', '#8a6a48'), [0.15, 1.2, 0]));
    const sail = new THREE.BufferGeometry(), Q = [], J = [], n = 14; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const y = i / n, x = j / n * (1 - y); Q.push(0.12 - x * 1.25, 0.42 + y * 1.85, 0.28 * Math.sin(Math.PI * Math.min(1, x * 1.3)) * (1 - y * 0.6)); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j; J.push(a, a + 1, a + n + 1, a + n + 1, a + 1, a + n + 2); } sail.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); sail.setIndex(J); sail.computeVertexNormals(); g.add(kit.mesh(sail, new THREE.MeshStandardMaterial({ color: '#f3e6cf', roughness: 0.9, side: THREE.DoubleSide, emissive: '#5a3a20', emissiveIntensity: 0.5 }))); return g; };
  const boats = [[-19, 13, 0], [-25, -6, 1.7], [-30, 8, 3.1]].map(([x, z, k]) => { const b = stage.add(hull()); b.scale.setScalar(1.25); return { b, x, z, k }; });
  return {
    update(t) { s.drift(t); for (const { b, x, z, k } of boats) { const X = x + t * 0.62, y = kit.swell(X, z, t, 0.8); b.position.set(X, y + 0.05, z); b.rotation.set(0.05 * Math.sin(t * 0.9 + k), 0.12, 0.05 * Math.sin(t * 0.7 + k * 2)); } },
    camera: (t, u) => ({ from: mix([-24, 1.6, 24], [-20, 4.6, 27], ramp(0, 1.15, u)), at: mix([-8, 3.2, 0], [-5, 4.2, 0], u), fov: 44 }),
    grade: { exposure: 0.82, bloom: 0.3, warmth: 0.12, vignette: 0.4 },
  };
}
