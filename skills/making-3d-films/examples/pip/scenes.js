// PIP AND THE LAST STAR: eight shots.
import { THREE, vec, mix, clamp01, ramp, settle, path, rng } from 'film/studio.js';
import * as kit from 'film/kit.js';
import { pip, plane, star, grumble, paw } from './cast.js';
import { world, tower, cloudTop } from './world.js';
const { sin, cos, PI, exp, min, max, abs } = Math, shake = (t, k) => [k * (sin(t * 47) + 0.6 * sin(t * 71 + 1)), k * (sin(t * 53 + 2) + 0.6 * sin(t * 83)), 0], plus = (a, b) => a.map((v, i) => v + b[i]);
const follow = (o, p) => plus([o.position.x, o.position.y, o.position.z], p);
function crew(stage, { layers = 14, starLight = 0.9, hold = true } = {}) { const a = stage.add(plane()), h = pip({ layers }); a.seat.add(h); const s = star(stage, { light: starLight }); if (hold) { h.bones.chest.add(s); s.position.set(-0.45, 0.40, 0.38); } return { a, h, s }; }
const WAVE = { armR: [-1.45, -0.1, 0], handR: [-0.5, 0, 0], armL: [-0.75, 0.2, 0.1] };

// 1. the plane bursts out of the clouds
export function home(stage, { seconds }) {
  const w = world(stage, 'gold', { centre: [0, 25] }), { a, h } = crew(stage), y = (t) => mix(-7.5, 6.6, ramp(-0.5, 2.1, t)) + 0.25 * sin(t * 1.7), z = (t) => t * 13; const t0 = 1.0;
  kit.puffs(stage, { count: 90, color: '#ffe8cc', shade: '#a98cb8', soft: 0.9, at: (i, t, r) => { const b = t0 - 0.35 + i / 90 * 0.9, k = t - b; if (k < 0 || k > 2.6) return null; const q = r[0] * 6.283, v = 1.6 + 3.2 * r[1]; return { at: [cos(q) * v * (1 - exp(-k * 1.6)) * 1.6, y(b) + 0.4 + (2.6 * r[2] + 0.6) * (1 - exp(-k * 1.4)) - 0.6 * k * k * 0.4, z(b) + sin(q) * v * 0.8 * k + 3 * k], size: (0.7 + 1.0 * r[3]) * (0.6 + 0.8 * Math.sqrt(k)), alpha: 0.8 * min(1, k * 7) * (1 - ramp(0.9, 2.6, k)) }; } });
  return { update(t) { w.sky.drift(t); w.u.uT.value = t; a.position.set(0, y(t), z(t)); a.rotation.set(mix(-0.42, 0.02, ramp(0.4, 2.6, t)), 0.12 * sin(t * 0.9), mix(0.42, -0.16, ramp(0.6, 3.6, t))); a.spin(t); w.around(a.position); h.act(t, { ...WAVE, joy: 1, jaw: 0.75, look: [0.15, 0.05], turn: [-0.08, 0.25 + 0.15 * sin(t * 1.4), 0.08 * sin(t * 2)] }); },
    camera: (t, u) => ({ from: [mix(6.6, 3.6, settle(u)), mix(5.4, 6.6, u) + 0.03 * sin(t * 9), z(t) + mix(17, 7.2, settle(u))], at: [0, mix(3.6, y(t) + 0.55, ramp(0, 1.6, t)), z(t)], fov: 36, focus: follow(a, [0, 0.6, 0.6]), aperture: 0.008 }), grade: { exposure: 0.8, bloom: 0.25, warmth: 0.04, saturation: 1.18, contrast: 0.35 } };
}

// 2. close on Pip; something rises behind
export function pilot(stage, { seconds }) {
  const w = world(stage, 'gold', { centre: [0, -40], calm: (x, z) => 2.2 }), { a, h, s } = crew(stage, { layers: 20, starLight: 0.8 }), g = stage.add(grumble({ layers: 14, cell: 0.07 })); g.scale.setScalar(12); const T = 2.35;
  return { update(t) { const f = ramp(T, T + 0.5, t), d = ramp(T - 0.7, T + 0.5, t); w.sky.drift(t); a.position.set(0, 7 + 0.1 * sin(t * 2.1), 0); a.rotation.set(0.02 * sin(t * 1.6), 0, 0.05 * sin(t * 1.3)); a.spin(t); w.sea.position.z = -t * 9; w.around([0, 7.8, 0]); w.key.intensity = mix(3.6, 0.9, d); w.fill.intensity = mix(0.85, 0.6, d); w.u.uDim.value = mix(1, 0.72, d);
      g.position.set(-12, mix(-34, 9.5, ramp(0.9, 3.2, t)), -52); g.act(t, { anger: 1, jaw: 0.25, look: [0.25, -0.15], turn: [0.12, 0.28, 0], blink: 1 - ramp(2.75, 2.95, t) });
      h.act(t, { armR: [-1.45, -0.1, 0], handR: [-0.5, 0, 0], armL: [-0.7, 0.2, 0.1], joy: 1 - f, fear: f, ears: f, jaw: mix(0.5 + 0.15 * sin(t * 3), 0.15 + 0.5 * ramp(3.3, 3.6, t), f), look: [mix(-0.35, 0.55 * sin(min(1, (t - T) * 1.6) * PI * 0.5), f), mix(-0.28, 0.12, f)], turn: [mix(0.12, -0.04, f) , mix(-0.32, 0.12, f), mix(-0.14, 0.02, f) + 0.012 * f * sin(t * 55)], blink: t > 0.6 && t < T }); },
    camera: (t, u) => ({ from: plus([mix(1.25, 0.72, u), mix(8.55, 8.35, u), mix(4.5, 3.5, settle(u))], shake(t, 0.004 + 0.012 * ramp(2.4, 3.4, t))), at: [mix(-0.1, -0.2, u), 8.02, 0], fov: 33, focus: [0.05, 8.05, 0.3], aperture: 0.016 }), grade: { exposure: 0.78, bloom: 0.25, warmth: 0.04, saturation: 1.15, contrast: 0.35 } };
}

// 3. the Grumble
export function rise(stage, { seconds }) {
  const w = world(stage, 'storm', { centre: [0, -10], calm: (x, z) => 9 * exp(-((x * x + (z + 42) ** 2) / 700)) + 8 * exp(-(((x - 5) / 26) ** 2 + ((z - 14) / 24) ** 2)) }), { a, h } = crew(stage, { layers: 8 }), g = stage.add(grumble({ layers: 22 })), P = [1, -1].map((s) => { const p = stage.add(paw({ side: s, layers: 14 })); p.scale.setScalar(8); return p; }); g.scale.setScalar(13); w.key.shadow.camera.left = w.key.shadow.camera.bottom = -45; w.key.shadow.camera.right = w.key.shadow.camera.top = 45; w.key.shadow.camera.far = 300; stage.sunReach = 32; w.key.shadow.camera.updateProjectionMatrix();
  const roar = (t) => ramp(1.15, 1.6, t) * (1 - 0.25 * ramp(3.0, 3.6, t)), up = (t) => mix(-30, 19, ramp(-0.6, 1.5, t));
  kit.puffs(stage, { count: 90, color: '#ffc4a4', shade: '#6a5896', soft: 0.9, at: (i, t, r) => { const b = -0.4 + i / 90 * 2.2, k = t - b; if (k < 0) return null; const q = r[0] * 6.283, R = 22 + 9 * r[1]; return { at: [cos(q) * (R + 7 * k), -4 + 12 * r[2] * (1 - exp(-k * 1.5)) - 1.5 * k * k, -42 + sin(q) * (R * 0.6 + 6 * k)], size: (4 + 5 * r[3]) * (0.6 + 0.5 * k), alpha: 0.75 * min(1, k * 4) * (1 - ramp(1.2, 3.2, k)) }; } });
  return { update(t) { w.sky.drift(t); w.u.uT.value = t; g.position.set(0, up(t), -42); g.act(t, { anger: 1, jaw: roar(t), turn: [mix(0.25, -0.12, ramp(0.9, 1.5, t)), 0.05 * sin(t * 2), 0.03 * sin(t * 31) * roar(t)], look: [0.05, -0.12] }); P.forEach((p, i) => { const s = i ? -1 : 1, k = ramp(0.2 + i * 0.15, 1.5, t); p.position.set(s * mix(26, 24, k), mix(-26, 5.5, k) + sin(t * 5 + i), -25); p.rotation.set(-1.05 - 0.15 * sin(t * 4), s * -0.25, s * -0.3); p.curl(0.35 + 0.25 * sin(t * 6 + i)); });
      a.position.set(mix(-1, 4.5, settle(t / seconds)), 4.4 + 0.5 * sin(t * 2.2), mix(-6, 16, t / seconds)); a.rotation.set(-0.05, 0.12, -0.22 + 0.12 * sin(t * 2)); a.spin(t); w.around([0, 14, -34]); h.act(t, { fear: 1, ears: 1, jaw: 1, armR: WAVE.armR, look: [0.3, 0.1], turn: [0, 0.6 * sin(t * 2), 0] }); },
    camera: (t, u) => ({ from: plus([mix(5, 8.5, u), mix(4.2, 3.2, u), mix(29, 30, u)], shake(t, 0.03 + 0.2 * ramp(1.2, 1.6, t) * (1 - 0.5 * u))), at: [1.5, mix(7, 12.5, ramp(0, 1.6, t)), -20], fov: mix(50, 54, u) }), grade: { exposure: 0.95, bloom: 0.25, warmth: 0.05, saturation: 1.12, contrast: 0.3 } };
}

// 4. the chase
const X = path([[0, [0, 9, 0]], [1.1, [7, 7.5, 0]], [2.3, [-7, 10, 0]], [3.4, [5, 8, 0]], [4.8, [-2, 11, 0]]]), Z = (t) => t * 30;
export function chase(stage, { seconds }) {
  const w = world(stage, 'storm', { centre: [0, 60], size: 380 }), { a, h } = crew(stage, { layers: 10 }), g = stage.add(grumble({ layers: 16 })), p = stage.add(paw({ side: 1, layers: 12 })); g.scale.setScalar(12); p.scale.setScalar(7.5); stage.sunReach = 26; Object.assign(w.key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 260 }); w.key.shadow.camera.updateProjectionMatrix();
  const r = rng(12); [[-15, 8, 14, 5], [17, 40, 19, 6], [-26, 66, 21, 6], [15, 92, 16, 5], [-14, 118, 18, 5], [19, 140, 24, 7], [-34, 20, 26, 8], [36, 66, 30, 9], [-38, 100, 27, 8], [-30, 150, 22, 7], [40, 120, 26, 8], [32, 5, 22, 7]].forEach(([x, z, y, R], i) => { const o = stage.add(tower(i + 1, 46, R)); o.position.set(x, y, z); });
  kit.puffs(stage, { count: 120, color: '#ffc4a4', shade: '#6a5896', soft: 0.9, at: (i, t, q) => { const b = i / 120 * 5 - 0.3, k = t - b; if (k < 0 || k > 1.8) return null; const s = q[0] < 0.5 ? -1 : 1; return { at: [s * (13 + 9 * q[1] + 8 * k), -3 + 11 * q[2] * (1 - exp(-k * 2)) - k * k * 2, Z(b) - 30 + 14 * q[3]], size: (3 + 4 * q[4]) * (0.7 + 0.6 * k), alpha: 0.7 * min(1, k * 6) * (1 - ramp(0.6, 1.8, k)) }; } });
  const roll = (t) => { const v = (X(t + 0.05)[0] - X(t - 0.05)[0]) / 0.1; return v * 0.06 + ramp(1.9, 2.9, t) * PI * 2; };
  return { update(t) { w.sky.drift(t); const [x, y] = X(t), gx = X(max(0, t - 0.35)); a.position.set(x, y, Z(t)); a.rotation.set(-0.02, 0.1 * sin(t * 2), roll(t)); a.spin(t); h.act(t, { fear: 1, ears: 0.8, jaw: 0.7, armR: WAVE.armR, look: [0.2, 0.05], turn: [0, 0.35 * sin(t * 2.5), 0] });
      const bite = max(0, sin(t * 4.4 - 0.6)); g.position.set(gx[0] * 0.4 - 6 * sin(t * 1.1), 14 + 2.2 * sin(t * 4.4), Z(t) - mix(52, 33, ramp(0, 4.2, t))); g.act(t, { anger: 1, jaw: 0.25 + 0.75 * bite, turn: [0.12 - 0.16 * bite, 0.08 * sin(t * 2.2), 0.10 * sin(t * 4.4)], look: [x * 0.02, -0.18] });
      const k = ramp(2.7, 3.5, t); p.position.set(mix(30, -5, k), mix(16, 5, k) + 6 * sin(k * PI), Z(t) - 12); p.rotation.set(-0.5, -0.5 + 0.9 * k, 0.9 - 1.6 * k); p.curl(k * 0.8); w.around([x * 0.5, 11, Z(t) - 8]); },
    camera: (t, u) => { const c = X(t + 0.12); return { from: plus([c[0] * 0.75 + mix(3.4, -3, u), c[1] - mix(1.2, 0.2, u), Z(t) + mix(10.5, 9.4, u)], shake(t, 0.05)), at: [X(t)[0] * 0.86, X(t)[1] + 1.6, Z(t) - 6], fov: 58, roll: 0.05 * sin(t * 1.9) }; }, shutter: 0.6, grade: { exposure: 0.95, bloom: 0.25, warmth: 0.05, saturation: 1.12, contrast: 0.3 } };
}

// 5. inside the mouth
export function jaws(stage, { seconds }) {
  const w = world(stage, 'storm', { centre: [0, 40], flip: true }), { a, h } = crew(stage, { layers: 8 }), g = stage.add(grumble({ layers: 12 })); g.scale.setScalar(12); g.position.set(0, 12, 0); w.fill.intensity = 1.0; const mouth = stage.lamp({ at: [0, 9.4, 2.5], color: '#ff9a80', power: 70 });
  const J = (t) => mix(0.95, 0.0, Math.pow(ramp(0.45, 1.5, t), 1.3)) + 0.03 * sin(t * 30);
  return { update(t) { w.sky.drift(t); w.sea.position.z = -t * 26; g.act(t, { anger: 1, jaw: J(t), shut: ramp(1.2, 1.55, t), turn: [-0.10, 0, 0] }); a.position.set(1.6 * sin(t * 2.4), 9.4 + 0.5 * sin(t * 3.1), mix(15.5, 21, t / seconds)); a.rotation.set(-0.1, 0, 0.5 * sin(t * 3.2)); a.spin(t); mouth.intensity = 70 * (1 - ramp(0.9, 1.5, t)); w.around([0, 10, 12]); h.act(t, { fear: 1, ears: 1, jaw: 1, turn: [0, 2.6, 0], armR: WAVE.armR }); },
    camera: (t) => ({ from: plus([0.6, 9.9, 1.0], shake(t, 0.05)), at: [0.3, 9.2, 20], fov: 68, near: 0.3 }), grade: { exposure: 0.95, bloom: 0.25, saturation: 1.12, contrast: 0.3 } };
}

// 6. the star falls, and is caught
export function fall(stage, { seconds }) {
  const w = world(stage, 'dusk', { centre: [0, 0], calm: () => 3 }), s = stage.add(star(stage, { light: 9, size: 5 })), p = stage.add(paw({ side: -1, layers: 24, cell: 0.045 })); p.scale.setScalar(3.4); const T = 1.95, y = (t) => t < T ? mix(17, 1.72, Math.pow(t / T, 1.35)) : 1.72 - 0.5 * exp(-(t - T) * 3) * sin((t - T) * 9), top = (t) => mix(-9, 0, settle((t - 0.55) / 1.15));
  const trail = kit.puffs(stage, { count: 60, color: '#ffd68a', shade: '#ff9a4a', soft: 0.4, glow: 1.2, at: (i, t, r) => { const b = i / 60 * T, k = t - b; if (k < 0 || k > 1.2) return null; return { at: [0.5 * (r[0] - 0.5) + 0.8 * k * (r[1] - 0.5), y(b) + 0.4 * k + (r[2] - 0.5), 0.5 * (r[3] - 0.5)], size: 0.03 + 0.04 * r[4], alpha: 0.6 * (1 - k / 1.2) }; } });
  return { update(t) { w.sky.drift(t); const dip = t > T ? -0.55 * exp(-(t - T) * 2.2) * sin((t - T) * 5) : 0; p.position.set(0, top(t) + dip, -0.2); p.rotation.set(0.12, 0.45, 0.04 * sin(t * 1.5)); p.curl(0.18 + 0.42 * ramp(T, T + 1.1, t)); s.position.set(0, y(t) + dip, 0); s.rotation.set(-0.62, 0.3 + 0.1 * sin(t * 2), mix(-4.2, 0.06, settle(t / T)) + 0.06 * sin(t * 3)); s.shine(0.9 + 0.1 * sin(t * 5)); w.u.uLamp.value.set(0, y(t), 0); w.around([0, 0, 0]); },
    camera: (t, u) => ({ from: [mix(4.6, 3.2, u), mix(18, 8.6, ramp(0, 2.2, t)), mix(12.5, 9.5, u)], at: [0, y(max(0, t - 0.06)) - 0.6 * ramp(1.2, 2.2, t), 0], fov: 36, focus: [0, y(t), 0], aperture: 0.06 }), grade: { exposure: 1.05, bloom: 0.4, warmth: 0.05, saturation: 1.1, contrast: 0.25 } };
}

// 7. it was only afraid of the dark
export function why(stage, { seconds, lines }) {
  const w = world(stage, 'dusk', { centre: [0, -10], calm: (x, z) => 6 + 7 * exp(-((x * x + (z + 8) ** 2) / 500)) }), g = stage.add(grumble({ layers: 26, cell: 0.05 })), p = stage.add(paw({ side: 1, layers: 16 })), s = stage.add(star(stage, { light: 60, size: 8 })), { a, h } = crew(stage, { layers: 12, hold: false, starLight: 0 }); stage.far.add(kit.stars(stage, { upper: true, count: 900, power: 0.5, milkyWay: 0.1 })); g.scale.setScalar(12); p.scale.setScalar(6.4);
  stage.sunReach = 26; Object.assign(w.key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 260 }); w.key.shadow.camera.updateProjectionMatrix();
  return { update(t) { w.sky.drift(t); const k = ramp(0.6, 2.4, t), b = sin(t * 1.5), q = ramp(3.6, 4.6, t); g.position.set(0, 13 + 0.35 * b, -16); g.act(t, { anger: 0.25 * (1 - k), soft: k, shut: k, jaw: 0, ears: k, look: [mix(-0.16, 0.36, q), mix(-0.42, -0.10, q)], turn: [mix(0.16, 0.08, q), mix(-0.12, 0.16, q), 0.07 * k], blink: max(0, 1 - abs(t - 3.3) * 9) });
      p.position.set(-6.5, 3.2 + 0.35 * b, 3.4); p.rotation.set(0.15, 0.5, -0.12); p.curl(0.35); s.position.set(-7.2, 6.9 + 0.35 * b + 0.2 * sin(t * 2.1), 4.4); s.rotation.set(0, 0.15, 0.08 * sin(t * 1.8)); s.shine(0.85 + 0.12 * sin(t * 2.7)); w.u.uLamp.value.copy(s.position); w.around([0, 12, -8]);
      a.position.set(mix(30, 16, settle((t - 0.8) / 3.4)), 11.5 + 0.5 * sin(t * 1.6), 6); a.rotation.set(-0.04, mix(-1.3, -2.05, settle((t - 0.8) / 3.4)), 0.12 + 0.05 * sin(t * 1.4)); a.scale.setScalar(1.0); a.spin(t); h.act(t, { wind: 0.5, joy: q, jaw: 0.3, look: [-0.2, 0.25], turn: [-0.25, -0.35, 0] }); },
    camera: (t, u) => ({ from: [mix(5.5, 2.5, u), mix(8.6, 9.6, u), mix(41, 35, ramp(-0.5, seconds, t))], at: [mix(1.2, 0.9, u), mix(12.6, 12.9, u), -8], fov: 40, focus: [0, 14, -5], aperture: 0.05 }), grade: { exposure: 1.1, bloom: 0.35, warmth: 0.06, saturation: 1.1, contrast: 0.25 } };
}

// 8. good night
export function night(stage, { seconds }) {
  const w = world(stage, 'night', { centre: [0, -10], calm: (x, z) => 5 }), g = stage.add(grumble({ layers: 30 })), { a, h } = crew(stage, { layers: 18, hold: false, starLight: 0 }), s = stage.add(star(stage, { light: 190, size: 9 })); stage.far.add(kit.stars(stage, { upper: true, milkyWay: 0.75 })); g.scale.setScalar(12); a.seat.remove(h); stage.add(h); h.scale.setScalar(4.2);
  stage.sunReach = 26; Object.assign(w.key.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, far: 260 }); w.key.shadow.camera.updateProjectionMatrix();
  return { update(t) { w.sky.drift(t); const b = sin(t * 1.25); g.position.set(0, 4.2 + 0.4 * b, -16); g.act(t, { soft: 0.7, sleep: 1, shut: 1, ears: 1, turn: [0.10, 0.06, 0.05] }); s.position.set(-10.3, 26.4 + 0.42 * b, -8.8); s.rotation.set(0, 0.2, 0.16 * sin(t * 1.3)); s.shine(0.85 + 0.12 * sin(t * 2)); w.u.uLamp.value.copy(s.position);
      h.position.set(-0.4, 21.0 + 0.42 * b, -13.2); h.rotation.set(0.15, -0.15, 0.10); h.act(t, { wind: 0.08, sleep: 1, joy: 0.6, jaw: 0.08, ears: 0.4, turn: [0.28, 0.1, 0.22], armL: [-0.5, 0, 0], armR: [-0.5, 0, 0] }); for (const n of ['legL', 'legR']) h.bones[n].rotation.x = -1.2; a.position.set(17.5, 3.4 + 0.3 * sin(t * 0.9), 1); a.rotation.set(-0.08, -0.7, 0.08 + 0.02 * b); a.scale.setScalar(1.25); w.around([0, 10, -10]); },
    camera: (t, u) => ({ from: [mix(3, 5, u), mix(23, 25, u), mix(18, 36, settle(u * 0.9))], at: [mix(0.4, 0, ramp(0, 0.6, u)), mix(22, 20, ramp(0, 0.75, u)), -12], fov: 42, focus: [0, 20, -10], aperture: 0.03 }), grade: { exposure: 1.15, bloom: 0.4, saturation: 1.08, contrast: 0.2 } };
}
