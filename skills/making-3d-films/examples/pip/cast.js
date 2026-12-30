// The cast: Pip the red panda, his plane, the Grumble, the star.
import { THREE, vec, mix, clamp01, ramp, rng } from 'film/studio.js';
import * as kit from 'film/kit.js';
import { sculpt, eye, ribbon } from 'film/sculpt.js';

export function pip({ layers = 18, cell = 0.022 } = {}) {
  const R = '#c2501c', W = '#fff0da', D = '#33180f', M = '#5b1a18';
  const g = sculpt({ cell, soft: 0.05, ao: 0.55, bald: [[0.17, 1.15, 0.29, 0.125], [-0.17, 1.15, 0.29, 0.125], [0, 1.095, 0.53, 0.06]],
    bones: { hips: [0, 0.2, 0], chest: [0, 0.5, 0, 'hips'], head: [0, 0.78, 0.02, 'chest'], jaw: [0, 0.93, 0.12, 'head'], earL: [0.27, 1.38, -0.02, 'head'], earR: [-0.27, 1.38, -0.02, 'head'], armL: [0.24, 0.62, 0, 'chest'], armR: [-0.24, 0.62, 0, 'chest'], handL: [0.44, 0.4, 0.06, 'armL'], handR: [-0.44, 0.4, 0.06, 'armR'], legL: [0.14, 0.15, 0.02, 'hips'], legR: [-0.14, 0.15, 0.02, 'hips'], tail1: [0, 0.18, -0.2, 'hips'], tail2: [0, 0.3, -0.55, 'tail1'], tail3: [0, 0.55, -0.85, 'tail2'] },
    parts: [
      { ball: [0.29, 0.34, 0.26], at: [0, 0.36, 0], color: R, bone: 'hips' }, { ball: [0.23, 0.22, 0.2], at: [0, 0.6, 0], color: R, bone: 'chest', blend: 0.2 }, { ball: [0.2, 0.27, 0.12], at: [0, 0.4, 0.17], color: D, bone: 'hips', blend: 0.06, proud: 0.05 },
      { ball: [0.46, 0.38, 0.38], at: [0, 1.1, 0], color: R, bone: 'head', blend: 0.08 }, { ball: [0.36, 0.2, 0.28], at: [0, 1.28, 0.02], color: R, bone: 'head', blend: 0.15 },
      { ball: [0.2, 0.15, 0.14], at: [0.29, 0.99, 0.16], color: W, bone: 'head', blend: 0.14, mirror: true }, { ball: [0.17, 0.115, 0.17], at: [0, 1.02, 0.36], color: W, bone: 'head', blend: 0.1, fur: 0.45 },
      { ball: [0.075, 0.05, 0.06], at: [0.18, 1.345, 0.27], turn: [-0.4, 0.3, 0.35], color: W, bone: 'head', blend: 0.05, mirror: true, proud: 0.012, fur: 0.35 },
      { ball: [0.045, 0.12, 0.05], at: [0.2, 0.96, 0.31], turn: [0, 0, -0.35], color: '#6b2410', bone: 'head', blend: 0.05, mirror: true, over: 1.2 },
      { ball: [0.135, 0.075, 0.15], at: [0, 0.875, 0.3], turn: [0.25, 0, 0], color: W, bone: 'jaw', blend: 0.03, fur: 0.4 },
      { ball: [0.115, 0.05, 0.16], at: [0, 0.935, 0.42], turn: [0.12, 0, 0], color: M, cut: true, blend: 0.02 }, { ball: [0.07, 0.026, 0.1], at: [0, 0.907, 0.36], turn: [0.25, 0, 0], color: '#e8697a', bone: 'jaw', blend: 0.01, fur: 0 },
      { ball: [0.056, 0.042, 0.036], at: [0, 1.095, 0.525], color: '#1d1012', bone: 'head', blend: 0.012, fur: 0 },
      { ball: [0.15, 0.17, 0.07], at: [0.3, 1.45, -0.03], turn: [0, 0.2, -0.5], color: R, bone: 'ear_', blend: 0.08, mirror: true }, { ball: [0.095, 0.115, 0.05], at: [0.305, 1.45, 0.035], turn: [0, 0.2, -0.5], color: W, bone: 'ear_', blend: 0.02, mirror: true, fur: 0.8 }, { ball: [0.055, 0.075, 0.04], at: [0.3, 1.435, 0.07], turn: [0, 0.2, -0.5], color: '#4a1e14', bone: 'ear_', blend: 0.02, mirror: true, fur: 0.4 },
      { path: [[0.2, 0.62, 0], [0.34, 0.5, 0.03], [0.44, 0.4, 0.06]], r: [0.1, 0.085, 0.085], color: D, bone: 'arm_', blend: 0.07, mirror: true }, { ball: [0.1, 0.095, 0.1], at: [0.49, 0.34, 0.09], color: D, bone: 'hand_', blend: 0.05, mirror: true, fur: 0.6 }, { path: [[0.43, 0.36, 0.13], [0.42, 0.34, 0.2]], r: 0.036, color: D, bone: 'hand_', blend: 0.03, mirror: true, fur: 0.5 }, { path: [[0.5, 0.31, 0.15], [0.51, 0.27, 0.2]], r: 0.036, color: D, bone: 'hand_', blend: 0.03, mirror: true, fur: 0.5 },
      { path: [[0.14, 0.18, 0.02], [0.17, 0.06, 0.06]], r: [0.13, 0.11], color: D, bone: 'leg_', blend: 0.07, mirror: true }, { ball: [0.105, 0.075, 0.17], at: [0.18, 0.02, 0.14], color: D, bone: 'leg_', blend: 0.05, mirror: true },
      ...Array.from({ length: 9 }, (_, i) => { const p = (k) => [0, 0.17 + 0.5 * k * k, -0.2 - 0.75 * k], a = i / 9, b = (i + 1) / 9; return { path: [p(a), p(b)], r: [0.1 + 0.07 * Math.sin(a * 3), 0.1 + 0.07 * Math.sin(b * 3)], color: i % 2 ? '#f0a565' : (i > 7 ? D : R), bone: i < 3 ? 'tail1' : i < 6 ? 'tail2' : 'tail3', blend: 0.04, edge: 0.012 }; }),
    ] });
  g.fur({ length: 0.058, density: 85, layers, comb: [0, -0.9, -0.5], rim: '#ffe2c0', rimPower: 0.5 });
  const E = [1, -1].map((s) => { const e = eye({ size: 0.128, iris: '#8a4a1a', fuzz: {}, skin: '#c2501c', pupil: 0.5, irisSize: 0.80 }); g.pin('head', e, [s * 0.168, 1.15, 0.272]); e.rotation.y = s * 0.2; e.side = s; return e; });
  // goggles on the forehead
  const gog = new THREE.Group(), brass = kit.surface('polished', '#c08a3a'), strap = kit.surface('fabric', '#4a2a1a'); for (const s of [1, -1]) { gog.add(kit.mesh(new THREE.TorusGeometry(0.098, 0.024, 16, 40), brass, [s * 0.12, 0, 0], { turn: [0, s * 0.25, 0] }), kit.mesh(new THREE.SphereGeometry(0.098, 32, 16, 0, Math.PI * 2, 0, 0.9).rotateX(Math.PI / 2).translate(0, 0, -0.055), new THREE.MeshPhysicalMaterial({ color: '#1d5a63', roughness: 0.05, metalness: 0.4, clearcoat: 1 }), [s * 0.12, 0, 0.0], { turn: [0, s * 0.25, 0] })); } gog.rotation.x = -0.72; gog.scale.setScalar(1.08); g.pin('head', gog, [0, 1.485, 0.26]);
  const band = kit.mesh(new THREE.TorusGeometry(0.4, 0.026, 10, 80), strap); band.scale.set(1.09, 0.9, 1.5); band.rotation.x = Math.PI / 2 - 0.12; g.pin('head', band, [0, 1.36, -0.05]);
  // scarf
  const knot = kit.mesh(new THREE.TorusGeometry(0.2, 0.066, 16, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#12807c', roughness: 0.95 })); knot.scale.set(1.15, 1.1, 1.05); g.pin('chest', knot, [0, 0.77, 0.02]);
  const tails = [0, 1].map((i) => { const r = ribbon({ width: 0.13, color: '#159089', stripe: '#ffd9a0' }); g.bones.chest.add(r); return r; });
  const B = g.bones, blinkAt = (t) => { const k = (t + 0.7) % 2.7; return k < 0.16 ? Math.sin(k / 0.16 * Math.PI) : 0; };
  /** pose: wind 0..1, look [x,y], turn [x,y,z] head, joy 0..1, fear 0..1, lids, jaw, sleep */
  g.act = (t, { wind = 1, look = [0, 0], turn = [0, 0, 0], joy = 0, fear = 0, jaw = 0, sleep = 0, armL = [0, 0, 0], armR = [0, 0, 0], handL = [0, 0, 0], handR = [0, 0, 0], ears = 0, blink = true } = {}) => {
    B.head.rotation.set(turn[0], turn[1], turn[2]); B.chest.rotation.set(0.02 * Math.sin(t * 2.4), 0, 0); B.chest.scale.setScalar(1 + 0.012 * Math.sin(t * 2.6));
    B.jaw.rotation.x = -0.2 + jaw * 0.62; const f = wind * (0.10 * Math.sin(t * 23) + 0.05 * Math.sin(t * 37 + 1)); B.earL.rotation.set(-0.35 * wind - ears * 0.5 + f, 0, -0.25 * wind - ears * 0.75 + f * 0.5); B.earR.rotation.set(-0.35 * wind - ears * 0.5 - f, 0, 0.25 * wind + ears * 0.75 + f * 0.5);
    B.armL.rotation.set(...armL); B.armR.rotation.set(...armR); B.handL.rotation.set(...handL); B.handR.rotation.set(...handR); for (const [i, n] of ['tail1', 'tail2', 'tail3'].entries()) B[n].rotation.set(0.1 * Math.sin(t * 5 - i), 0.18 * Math.sin(t * 6 - i * 0.9), 0);
    const b = Math.max(blink ? blinkAt(t) : 0, sleep); for (const e of E) { e.look(look[0] - e.side * 0.13, look[1]); e.lids(clamp01(Math.max(b, 0.16 - fear * 0.3)), Math.max(b * 0.7, joy * 0.42), e.side * (0.12 * joy - 0.28 * fear)); e.pupil(0.55 - 0.24 * fear + 0.08 * joy); e.scale.setScalar(1 + 0.10 * fear); }
    tails.forEach((r, i) => r.shape(t, (s) => { const w = s * wind; return [0.10 - i * 0.16 + 0.10 * w * Math.sin(t * 9 - s * 7 + i * 1.7), 0.27 - i * 0.04 + mix(-0.55 * s, 0.10 * s, wind) + 0.13 * w * Math.sin(t * 13 - s * 9 + i * 2.1), -0.18 - s * mix(0.12, 1.25 - i * 0.25, wind)]; }));
  };
  g.eyes = E; g.act(0); return g;
}

/** a stubby plane; nose along +z; the pilot sits at .seat */
export function plane() {
  const g = new THREE.Group(), cream = '#fff0d2', red = '#c8332a', blue = '#1d6f86', wood = kit.surface('wood', '#a5673a'), brass = kit.surface('polished', '#c9974a'), dark = kit.surface('metal', '#3b3d42');
  const body = sculpt({ cell: 0.045, ao: 0.4, material: { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }, parts: [
    { path: [[0, 0, 1.35], [0, 0.02, 0.3], [0, 0.1, -1.2], [0, 0.22, -2.5]], r: [0.6, 0.64, 0.42, 0.13], blend: 0 }, { ball: [0.42, 0.3, 0.55], at: [0, 0.42, -0.75], blend: 0.3 }, { ball: [0.4, 0.55, 0.47], at: [0, 0.62, 0.0], cut: true, color: '#4a2616', blend: 0.05 } ],
    paint: (x, y, z, c) => { if (c.fur === 0) return null; const k = new THREE.Color(z > 1.02 ? red : y < -0.12 + 0.10 * z * -0.4 ? blue : (y < -0.05 - 0.04 * z ? red : cream)); return k; } });
  g.add(body); const rim = kit.mesh(new THREE.TorusGeometry(0.41, 0.05, 14, 60).rotateX(Math.PI / 2), kit.surface('fabric', '#7a3d22')); rim.scale.set(1, 1, 1.15); rim.position.set(0, 0.555, 0); rim.rotation.x = -0.03; g.add(rim);
  g.add(kit.mesh(kit.lathe([[0.3, 0.42], [0.5, 0.40], [0.62, 0.25], [0.66, 0], [0.64, -0.12]]), kit.surface('paint', red), [0, 0, 1.45], { turn: [Math.PI / 2, 0, 0] }), kit.mesh(new THREE.CircleGeometry(0.5, 40), kit.surface('metal', '#17181b'), [0, 0, 1.80])); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.add(kit.mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.3, 14), dark, [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 1.82], { turn: [0, 0, a - Math.PI / 2] })); }
  const wing = (w, y, z, tip) => { const m = sculpt({ cell: 0.06, ao: 0.2, material: { roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 }, parts: [{ box: [w, 0.085, 0.56], round: 0.075, at: [0, 0, 0] }, { ball: [0.5, 0.085, 0.56], at: [w, 0, 0], blend: 0.02, mirror: true }], paint: (x) => { const a = Math.abs(x); return new THREE.Color(a > w - 0.02 ? red : (a > w - 0.3 && a < w - 0.14) ? blue : cream); } }); m.position.set(0, y, z); g.add(m); return m; };
  wing(2.6, -0.16, 0.42); for (const s of [1, -1]) g.add(kit.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.25, 10), wood, [s * 1.0, -0.5, 0.5], { turn: [0, 0, s * -1.05] }));
  const flat = (w, y, z, turn, sc) => { const m = sculpt({ cell: 0.04, ao: 0.2, material: { roughness: 0.38, clearcoat: 0.7 }, parts: [{ ball: [w, 0.05, 0.36] }], paint: (x, a, b) => new THREE.Color(b < -0.12 ? red : cream) }); m.position.set(0, y, z); m.rotation.set(...turn); g.add(m); }; flat(0.95, 0.24, -2.4, [0, 0, 0]); flat(0.55, 0.65, -2.45, [0.25, 0, Math.PI / 2]);
  for (const s of [1, -1]) { g.add(kit.mesh(new THREE.TorusGeometry(0.2, 0.09, 16, 36).rotateY(Math.PI / 2), kit.surface('clay', '#24211f'), [s * 0.62, -0.98, 0.75]), kit.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 24).rotateZ(Math.PI / 2), brass, [s * 0.62, -0.98, 0.75]), kit.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 10), dark, [s * 0.5, -0.7, 0.75], { turn: [0, 0, s * 0.3] })); }
  const prop = new THREE.Group(), blade = kit.surface('wood', '#a5673a', { transparent: true, opacity: 0.32, depthWrite: false }); prop.add(kit.mesh(new THREE.SphereGeometry(0.15, 32, 20), kit.surface('polished', '#d8a24c'), null, { scale: [1, 1, 1.5] })); for (const s of [0, 1]) { const b = kit.mesh(new THREE.SphereGeometry(1, 24, 14), blade, [0, (s ? -1 : 1) * 0.55, 0], { scale: [0.11, 0.55, 0.03] }); b.rotation.y = s ? 0.5 : -0.5; prop.add(b); } prop.position.set(0, 0, 1.98); g.add(prop);
  const disc = new THREE.Mesh(new THREE.RingGeometry(0.12, 1.1, 60), new THREE.MeshBasicMaterial({ color: '#d9b98c', transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false })); disc.position.z = 1.99; g.add(disc);
  // windscreen
  g.add(kit.mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.3, 40, 1, true, -0.85, 1.7), new THREE.MeshPhysicalMaterial({ color: '#dff4f6', transparent: true, opacity: 0.11, roughness: 0.03, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), [0, 0.74, 0.22], { shadow: false }));
  g.seat = new THREE.Group(); g.seat.position.set(0, -0.02, -0.06); g.add(g.seat); g.spin = (t) => { prop.rotation.z = t * 61; }; return g;
}

/** the little star */
export function star(stage, { light = 8, size = 1 } = {}) {
  const g = new THREE.Group(), pts = []; for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * 1.2566; pts.push({ path: [[0, 0, 0], [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0]], r: [0.085, 0.036], blend: 0.05, color: '#ffd76a' }); } const b = sculpt({ parts: pts, cell: 0.014, ao: 0.1, material: { color: '#d8d8d8', roughness: 0.45, emissive: C2('#ff9a1a', 0.62) } }); g.add(b); const ink = new THREE.MeshBasicMaterial({ color: '#3a1804' });
  for (const s of [1, -1]) g.add(kit.mesh(new THREE.SphereGeometry(0.017, 16, 12), ink, [s * 0.036, 0.014, 0.090], { shadow: false })); g.add(kit.mesh(new THREE.TorusGeometry(0.018, 0.006, 8, 20, Math.PI), ink, [0, -0.012, 0.094], { turn: [0, 0, Math.PI], shadow: false }));
  const h = kit.halo('#ffb040', 1.25, [0, 0, -0.10], 0.22), l = new THREE.PointLight('#ffb84a', light, 0); l.position.set(0, 0, 0); g.add(h, l); g.scale.setScalar(size); g.shine = (k, p = light) => { h.material.opacity = k; l.intensity = p * k; }; return g;
}
const C2 = (c, k) => new THREE.Color(c).multiplyScalar(k);

/** the Grumble: a giant of storm-cloud fur; head about 2.6 wide; looks along +z */
export function grumble({ layers = 24, cell = 0.055 } = {}) {
  const F1 = '#4a466b', F2 = '#b3a6c4', F3 = '#2c2946', H = '#f0a878', M = '#5a1626';
  const g = sculpt({ cell, soft: 0.12, ao: 0.6, bald: [[0.47, 0.5, 0.84, 0.34], [-0.47, 0.5, 0.84, 0.34], [0, 0.34, 1.28, 0.2]],
    bones: { root: [0, -2.4, -0.4], neck: [0, -0.9, -0.3, 'root'], head: [0, -0.3, -0.1, 'neck'], jaw: [0, -0.22, -0.05, 'head'], earL: [1.15, 0.6, -0.2, 'head'], earR: [-1.15, 0.6, -0.2, 'head'], browL: [0.45, 0.84, 0.8, 'head'], browR: [-0.45, 0.84, 0.8, 'head'] },
    parts: [
      { ball: [2.1, 1.9, 1.45], at: [0, -2.9, -0.6], color: F1, bone: 'root' }, { ball: [0.95, 0.85, 0.8], at: [1.75, -2.2, -0.45], color: F1, bone: 'root', blend: 0.5, mirror: true }, { ball: [1.15, 1.2, 0.5], at: [0, -2.7, 0.62], color: F2, bone: 'root', blend: 0.3 },
      { ball: [1.25, 0.95, 1.0], at: [0, 0.25, 0], color: F1, bone: 'head', blend: 0.25 }, { ball: [0.95, 0.55, 0.8], at: [0, 0.75, -0.05], color: F1, bone: 'head', blend: 0.35 }, { ball: [0.72, 0.36, 0.42], at: [0, 0.10, 0.88], color: F2, bone: 'head', blend: 0.22 },
      { ball: [0.36, 0.13, 0.2], at: [0.47, 0.86, 0.80], turn: [0.1, 0.35, 0], color: F3, bone: 'brow_', blend: 0.1, mirror: true, proud: 0.03, fur: 0.55 },
      { ball: [1.12, 0.44, 0.95], at: [0, -0.62, 0.17], color: F1, bone: 'jaw', blend: 0.16 }, { ball: [0.75, 0.30, 0.4], at: [0, -0.62, 0.83], color: F2, bone: 'jaw', blend: 0.2 },
      { ball: [0.93, 0.25, 1.0], at: [0, -0.30, 0.55], color: M, cut: true, blend: 0.05 }, { ball: [0.52, 0.14, 0.72], at: [0, -0.50, 0.42], color: '#d8607a', bone: 'jaw', blend: 0.05, fur: 0 },
      { ball: [0.2, 0.13, 0.12], at: [0, 0.34, 1.25], color: '#1c2036', bone: 'head', blend: 0.05, fur: 0 },
      { ball: [0.34, 0.2, 0.12], at: [1.35, 0.62, -0.2], turn: [0, 0.4, 0.35], color: F1, bone: 'ear_', blend: 0.16, mirror: true }, { ball: [0.22, 0.12, 0.08], at: [1.36, 0.62, -0.10], turn: [0, 0.4, 0.35], color: '#c98aa8', bone: 'ear_', blend: 0.04, mirror: true, fur: 0.4 },
      { path: [[0.62, 1.05, 0], [0.85, 1.4, -0.05], [1.02, 1.75, -0.02], [0.95, 2.1, 0.1]], r: [0.2, 0.16, 0.11, 0.03], color: H, bone: 'head', blend: 0.05, mirror: true, fur: 0 },
      { path: [[0, 1.2, -0.1], [0.05, 1.5, -0.2]], r: [0.2, 0.05], color: F2, bone: 'head', blend: 0.2 }, { path: [[0.15, 1.2, 0], [0.32, 1.42, -0.1]], r: [0.15, 0.04], color: F2, bone: 'head', blend: 0.2, mirror: true },
    ],
    paint: (x, y, z, c) => { if (c.fur > 0.05 || y < 1.1 || Math.abs(x) < 0.4) return null; const k = 0.72 + 0.28 * Math.pow(0.5 + 0.5 * Math.sin(y * 34 + 3 * kit.noise(x * 4, y * 4, z * 4)), 0.5), q = clamp01((y - 1.5) / 0.6); return { r: mix(c.r, 0.98, q * 0.6) * k, g: mix(c.g, 0.86, q * 0.6) * k, b: mix(c.b, 0.66, q * 0.6) * k }; } });
  g.fur({ length: 0.2, density: 24, layers, comb: [0, -1.1, -0.3], rim: '#ffd9c0', rimPower: 0.8, root: 0.4, tip: 1.35 });
  const ivory = kit.surface('clay', '#fff4dc', { roughness: 0.3, clearcoat: 0.6 }), tooth = (bone, x, y, z, h, r, up) => { const m = kit.mesh(kit.lathe([[r, 0], [r * 0.95, h * 0.3], [r * 0.6, h * 0.72], [r * 0.2, h * 0.96], [0, h]], 24), ivory); m.rotation.set(up ? 0.05 : Math.PI, 0, (up ? -1 : 1) * x * 0.12); g.pin(bone, m, [x, y, z]); };
  const arc = (a, rx, rz) => [Math.sin(a) * rx, Math.cos(a) * rz]; for (let i = -4; i <= 4; i++) { const [x, z] = arc(i * 0.27, 0.80, 0.98); tooth('jaw', x, -0.47, z + 0.05, Math.abs(i) === 3 ? 0.42 : 0.19 + 0.05 * ((i * i) % 3), Math.abs(i) === 3 ? 0.10 : 0.072, true); } for (let i = -4; i <= 3; i++) { const [x, z] = arc((i + 0.5) * 0.27, 0.80, 1.0); tooth('head', x, -0.10, z + 0.08, 0.17 + 0.05 * ((i * i + 1) % 3), 0.07, false); }
  const E = [1, -1].map((s) => { const e = eye({ size: 0.345, iris: '#f2a51c', fuzz: {}, skin: '#57527a', pupil: 0.42, irisSize: 0.72, white: '#fff6e0' }); g.pin('head', e, [s * 0.47, 0.50, 0.78]); e.rotation.y = s * 0.22; e.side = s; return e; }); const B = g.bones;
  /** anger 0..1, soft 0..1 (big gentle eyes), jaw 0..1, look, turn, sleep */
  g.act = (t, { anger = 0, soft = 0, jaw = 0, look = [0, 0], turn = [0, 0, 0], sleep = 0, ears = 0, blink = 0, shut = 0 } = {}) => {
    B.head.rotation.set(...turn); B.neck.rotation.set(0, 0, 0.02 * Math.sin(t * 1.3)); B.root.scale.setScalar(1 + 0.012 * Math.sin(t * 1.7)); B.jaw.rotation.x = -0.15 - 0.29 * shut + 0.72 * jaw; for (const s of [1, -1]) { const b = B[s > 0 ? 'browL' : 'browR'], r = b.userData.rest; b.rotation.z = s * (0.42 * anger - 0.34 * soft); b.position.set(r.x - s * 0.05 * anger, r.y - 0.13 * anger + 0.12 * soft, r.z + 0.03); B[s > 0 ? 'earL' : 'earR'].rotation.z = s * (0.5 * anger - 0.55 * ears + 0.05 * Math.sin(t * 3)); }
    for (const e of E) { const c = Math.max(sleep, blink); e.look(look[0] - e.side * 0.16, look[1]); e.lids(clamp01(Math.max(c, 0.12 + 0.24 * anger - 0.12 * soft)), Math.max(c * 0.6, 0.25 * soft, 0.18 * anger), e.side * (0.30 * anger - 0.16 * soft)); e.pupil(0.42 - 0.20 * anger + 0.24 * soft); e.scale.set(1, 1 - 0.2 * sleep, 1 - 0.28 * sleep); }
  };
  g.eyes = E; g.act(0); return g;
}

/** one huge paw, palm along +y, fingers along +z; .curl(0..1) */
export function paw({ side = 1, layers = 20, cell = 0.05 } = {}) {
  const F1 = '#4a466b', bones = { hand: [0, 0, 0] }, parts = [{ path: [[0, -0.1, -2.6], [0, -0.05, -0.7]], r: [0.62, 0.45], color: F1, bone: 'hand' }, { ball: [0.72, 0.34, 0.66], color: F1, bone: 'hand', blend: 0.3 }, { ball: [0.46, 0.14, 0.40], at: [0, 0.27, 0], color: '#d99aa6', bone: 'hand', blend: 0.08, fur: 0.1 }], tips = [];
  [-0.48, -0.16, 0.17, 0.48].forEach((x, i) => { const L = [0.62, 0.74, 0.74, 0.6][i], a = `a${i}`, b = `b${i}`; bones[a] = [x, 0, 0.5, 'hand']; bones[b] = [x * 1.15, 0, 0.5 + L * 0.55, a]; parts.push({ path: [[x, 0, 0.4], [x * 1.15, 0, 0.5 + L * 0.5]], r: 0.19, color: F1, bone: a, blend: 0.12 }, { path: [[x * 1.15, 0, 0.5 + L * 0.55], [x * 1.22, 0, 0.5 + L]], r: [0.19, 0.17], color: F1, bone: b, blend: 0.08 }, { ball: [0.11, 0.06, 0.13], at: [x * 1.2, 0.14, 0.5 + L], color: '#d99aa6', bone: b, blend: 0.03, fur: 0.1 }); tips.push([b, x * 1.22, 0.5 + L]); });
  bones.t = [side * 0.55, 0, -0.05, 'hand']; parts.push({ path: [[side * 0.5, 0, -0.1], [side * 0.92, 0.05, 0.3]], r: [0.2, 0.17], color: F1, bone: 't', blend: 0.14 }); const g = sculpt({ cell, soft: 0.08, bones, parts, ao: 0.5 }); g.fur({ length: 0.16, density: 26, layers, comb: [0, -0.4, -1], rim: '#ffd9c0', rimPower: 0.8 });
  const claw = kit.surface('clay', '#f1dcb8', { roughness: 0.35 }); for (const [b, x, z] of tips) { const m = kit.mesh(kit.lathe([[0.075, 0], [0.06, 0.12], [0.02, 0.24], [0, 0.27]], 16), claw); m.rotation.x = Math.PI / 2; g.pin(b, m, [x, -0.01, z + 0.12]); } g.curl = (k) => { for (let i = 0; i < 4; i++) { g.bones[`a${i}`].rotation.x = -k * 0.9; g.bones[`b${i}`].rotation.x = -k * 1.1; } g.bones.t.rotation.z = side * k * 0.7; }; return g;
}
