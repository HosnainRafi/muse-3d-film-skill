// One small shot for each group of parts. Copy from here.
import { THREE, vec, mix, ramp, settle } from 'film/studio.js';
import * as kit from 'film/kit.js';

export function earth(stage) {   // a planet at the edge of night, with city lights and a moon
  stage.backdrop(kit.stars(stage), 0.1); stage.sun({ from: [1, 0.25, -0.15], shadows: false }); const p = stage.add(kit.planet(stage, { kind: 'earth', radius: 2, cities: 1, seed: 2 })), m = stage.add(kit.planet(stage, { kind: 'rock', radius: 0.3, seed: 5 })); m.position.set(3.4, 1.5, -4);
  return { update(t) { p.rotation.y = 0.5 + t * 0.03; }, camera: (t, u) => ({ from: mix([-1.2, 0.5, 6.2], [-0.4, 0.7, 5.6], u), at: [0.6, 0.15, 0], fov: 42 }), grade: { bloom: 0.35 } };
}
export function ringed(stage) {
  stage.backdrop(kit.stars(stage, { seed: 9, tilt: -0.5 }), 0.1); stage.sun({ from: [0.8, 0.35, 0.55], shadows: false }); const g = stage.add(new THREE.Group()), p = kit.planet(stage, { kind: 'gas', radius: 1, seed: 4, colors: ['#e8d5a8', '#c79f68', '#a47a4c', '#f4e8cc'] }); g.add(p, kit.rings(stage, { inner: 1.35, outer: 2.35 })); g.rotation.set(0.35, 0, 0.3);
  return { update(t) { p.rotation.y = t * 0.1; }, camera: (t, u) => ({ from: mix([-2.4, 0.9, 5.4], [-1.2, 0.5, 4.6], settle(u)), at: [0, 0, 0], fov: 40 }) };
}
export function worlds(stage) {   // gas giant with a storm, lava, ice
  stage.backdrop(kit.stars(stage, { seed: 5 }), 0.1); stage.sun({ from: [0.7, 0.3, 0.7], shadows: false }); const a = stage.add(kit.planet(stage, { kind: 'gas', radius: 2, seed: 1, spot: 1 })), b = stage.add(kit.planet(stage, { kind: 'lava', radius: 0.7, seed: 3 })), c = stage.add(kit.planet(stage, { kind: 'ice', radius: 0.5, seed: 6 })); a.position.set(-1.6, 0.2, -1); b.position.set(1.7, -0.5, 1); c.position.set(2.1, 1.2, 0);
  return { update(t) { a.rotation.y = -0.85 + t * 0.06; b.rotation.y = t * 0.1; c.rotation.y = -t * 0.1; }, camera: (t, u) => ({ from: [mix(-0.6, 0.6, u), 0.2, 7], at: [0, 0.1, 0], fov: 40 }) };
}
export function valley(stage) {   // land, trees, rocks, morning mist
  const s = kit.sky('dawn', { sun: [-0.5, 0.2, -1], clouds: 0.5 }); stage.backdrop(s, 0.8); stage.sun({ from: [-0.6, 0.35, -0.8], color: '#ffc796', power: 3.4, reach: 16, around: [0, 1, 2] }); stage.fill({ sky: '#b4c4ee', ground: '#4a4638', power: 0.6 }); stage.scene.fog = new THREE.Fog('#e6b39a', 18, 85);
  const h = (x, z) => 0.10 * Math.abs(x) + 5.5 * Math.pow(kit.fbm(x * 0.05 + 3, z * 0.05 + 1), 1.6) * Math.min(1, 0.15 + Math.abs(x) * 0.09) + 0.5 * kit.fbm(x * 0.3, z * 0.3) - 0.4 + Math.max(0, -z - 12) * 0.13;
  stage.add(kit.terrain({ size: 110, detail: 300, height: h, color: (x, y, z, k) => k > 0.22 ? '#6d5f52' : y > 6 ? '#8a8b78' : '#5f6d38' })); const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  for (let k = 0; k < 3; k++) { stage.add(kit.scatter(kit.tree('pine', k + 1), leaf, 260, (i, r) => { const x = r() * 70 - 35, z = r() * 60 - 45; return Math.abs(x) < 3 + r() * 3 ? null : { at: [x, h(x, z) - 0.05, z], size: 1.6 + r() * 1.8 }; }, k + 11)); stage.add(kit.scatter(kit.tree('round', k + 1), leaf, 30, (i, r) => { const x = r() * 40 - 20, z = r() * 26 - 14; return Math.abs(x) < 3.5 ? null : { at: [x, h(x, z) - 0.05, z], size: 1.6 + r() * 1.1 }; }, k + 31)); } stage.add(kit.scatter(kit.rock(4), kit.surface('stone', '#7a7068'), 60, (i, r) => { const x = r() * 24 - 12, z = r() * 24 - 12; return { at: [x, h(x, z), z], size: 0.12 + r() * r() * 0.6 }; }));
  kit.puffs(stage, { count: 26, color: '#ffe3cf', shade: '#b7a6bd', soft: 0.7, at: (i, t, r) => ({ at: [r[0] * 34 - 17 + t * 0.25, 0.7 + r[1] * 1.0, -6 - r[2] * 24], size: 2.4 + r[3] * 2.6, alpha: 0.16 }) });
  return { camera: (t, u) => ({ from: mix([0.4, 2.0, 11], [-0.3, 2.6, 7], u), at: [0, 2.1, -10], fov: 46 }), grade: { exposure: 0.95, warmth: 0.15 } };
}
export function launch(stage) {   // fire and smoke that grow with time
  const s = kit.sky('dusk', { sun: [0.5, 0.12, -1], horizon: '#f0a070' }); stage.backdrop(s, 0.8); stage.sun({ from: [0.6, 0.35, 0.5], color: '#ffb488', power: 2.6, reach: 14, around: [0, 4, 0] }); stage.fill({ power: 0.5 }); stage.add(kit.terrain({ size: 160, detail: 120, height: (x, z) => 0.5 * kit.fbm(x * 0.06, z * 0.06) - 0.3, color: () => '#5c5040' }));
  const g = stage.add(new THREE.Group()), w = kit.surface('paint', '#f1ede4'), d = kit.surface('metal', '#5a5d63'); g.add(kit.mesh(kit.lathe([[0.45, 0.4], [0.5, 0.6], [0.5, 4.6], [0.44, 5.2], [0.28, 5.8], [0.08, 6.3], [0, 6.36]]), w), kit.mesh(kit.lathe([[0.2, 0.5], [0.24, 0.3], [0.36, 0]]), d), kit.mesh(new THREE.CylinderGeometry(0.505, 0.505, 0.35, 48), kit.surface('paint', '#b23a2c'), [0, 3.9, 0])); for (let i = 0; i < 4; i++) g.add(kit.mesh(new THREE.BoxGeometry(0.75, 0.9, 0.05), d, [Math.cos(i * 1.571) * 0.65, 0.85, Math.sin(i * 1.571) * 0.65], { turn: [0, -i * 1.571, 0] }));
  const fire = kit.mesh(kit.lathe([[0.001, -3.2], [0.16, -1.7], [0.27, -0.6], [0.2, 0]]), kit.glowing('#ffb45a', 7), null, { shadow: false }), glow = kit.halo('#ff9a4a', 9, [0, -0.8, 0], 0.8), lamp = stage.lamp({ color: '#ff9a4a', power: 0 }); g.add(fire, glow); const y = (t) => 0.45 * Math.pow(Math.max(0, t - 1.6), 2.2);
  kit.puffs(stage, { count: 230, color: '#ffe6d2', shade: '#75708a', soft: 0.9, at: (i, t, r) => { const b = 0.8 + i / 230 * 5.2, a = t - b; if (a < 0) return null; const h = y(b), ang = r[0] * 6.283, out = h < 2.5 ? (1 - Math.exp(-a * 0.9)) * (3.0 + 4.5 * r[1]) : 0.3 + a * 0.15; return { at: [Math.cos(ang) * out, Math.max(0.35, h - 1.6 + (h < 2.5 ? 0.5 + r[2] * 1.3 * Math.min(1, a) : 0)) + a * 0.12, Math.sin(ang) * out], size: 0.45 + 1.0 * Math.sqrt(a) * (0.7 + 0.6 * r[3]), alpha: 0.85 * Math.min(1, a * 5) * (1 - ramp(3.5, 7, a)) }; } });
  return { update(t) { const k = ramp(0.7, 1.2, t); g.position.y = y(t) + 0.3; fire.scale.set(k + 0.001, k * (1 + 0.07 * Math.sin(t * 41)) + 0.001, k + 0.001); glow.material.opacity = k; lamp.position.set(0, g.position.y - 0.6, 1.2); lamp.intensity = 260 * k; }, camera: (t, u) => ({ from: [mix(-11, -9.5, u), 1.5, 15], at: [0, 3.6 + 0.72 * y(t), 0], fov: 42, roll: 0.004 * Math.sin(t * 31) * ramp(0.8, 1.5, t) }) };
}
export function surfaces(stage) {   // the materials, close, with a shallow focus
  stage.backdrop(kit.sky('day', { clouds: 0.6 }), 0.8); stage.sun({ from: [-0.6, 0.7, 0.5], power: 2.4, reach: 5, soft: 0.04 }); stage.fill({ power: 0.5 }); stage.add(kit.mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), kit.surface('wood', '#6b4c36', { repeat: 7 })));
  [['foil', '#e2a23a'], ['metal', '#aab0b8'], ['polished', '#e8c8a8'], ['paint', '#b63d32'], ['clay', '#cf9a78'], ['stone', '#8b857d'], ['fabric', '#3f6480'], ['ice', '#bfe0ee'], ['glass', '#dff2ff'], ['wood', '#a8743f']].forEach(([k, c], i) => stage.add(kit.mesh(k === 'stone' ? kit.rock(3) : new THREE.SphereGeometry(1, 64, 48), kit.surface(k, c), [(i % 5 - 2) * 1.05, 0.45, i < 5 ? 0 : 1.15], { scale: 0.45 })));
  return { camera: (t, u) => ({ from: [mix(-1.5, 1.5, u), 1.7, 5.2], at: [0, 0.35, 0.5], fov: 36, focus: [0, 0.4, mix(1.2, 0, ramp(0.35, 0.7, u))], aperture: 0.06 }) };
}
