// sculpt.js: soft bodies for characters. You list simple forms, they melt together like clay, and bones move them.
import { THREE, vec, clamp01 } from 'film/studio.js';
import { NOISE } from 'film/kit.js';
const C = (c) => new THREE.Color(c), U = (value) => ({ value }), hyp = Math.hypot;
const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// ---------- forms: distance to the surface, negative inside
function form(p) {
  const [ax, ay, az] = p.at ?? p.path?.[0] ?? [0, 0, 0];
  if (p.path) { const Q = p.path, R = Array.isArray(p.r) ? p.r : [p.r, p.r], n = Q.length - 1, seg = []; for (let i = 0; i < n; i++) { const a = Q[i], b = Q[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], r = (j) => { const f = j / n * (R.length - 1), m = Math.min(R.length - 2, Math.floor(f)); return R[m] + (R[m + 1] - R[m]) * (f - m); }; seg.push([a, d, d[0] ** 2 + d[1] ** 2 + d[2] ** 2, r(i), r(i + 1)]); }
    return (x, y, z) => { let m = 1e9; for (const [a, d, l, r0, r1] of seg) { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp01((px * d[0] + py * d[1] + pz * d[2]) / l), q = hyp(px - d[0] * h, py - d[1] * h, pz - d[2] * h) - (r0 + (r1 - r0) * h); if (q < m) m = q; } return m; }; }
  const M = p.turn ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...p.turn)).invert().elements : null;
  const local = (f) => M ? (x, y, z) => { x -= ax; y -= ay; z -= az; return f(M[0] * x + M[4] * y + M[8] * z, M[1] * x + M[5] * y + M[9] * z, M[2] * x + M[6] * y + M[10] * z); } : (x, y, z) => f(x - ax, y - ay, z - az);
  if (p.box) { const [a, b, c] = p.box, r = p.round ?? 0.02; return local((x, y, z) => { const i = Math.abs(x) - a + r, j = Math.abs(y) - b + r, k = Math.abs(z) - c + r; return hyp(Math.max(i, 0), Math.max(j, 0), Math.max(k, 0)) + Math.min(Math.max(i, j, k), 0) - r; }); }
  const s = p.ball ?? 0.1; if (typeof s === 'number') return local((x, y, z) => hyp(x, y, z) - s);
  const [a, b, c] = s; return local((x, y, z) => { const k = hyp(x / a, y / b, z / c), q = hyp(x / a / a, y / b / b, z / c / c); return q < 1e-9 ? -Math.min(a, b, c) : k * (k - 1) / q; });
}

const hairs = ({ length, density, comb, root, tip, rim, rimPower }) => (h) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uH: U(h), uLen: U(length), uDen: U(density), uComb: U(vec(comb)), uRoot: U(root), uTip: U(tip), uRim: U(C(rim).multiplyScalar(rimPower)) });
      s.vertexShader = 'attribute float furry; uniform float uH, uLen; uniform vec3 uComb; varying vec3 vB; varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = position; vF = furry; vec3 lean = uComb - normal * dot(uComb, normal); transformed += (normal * uH + lean * uH * uH * 0.8) * uLen * furry;');
      s.fragmentShader = NOISE + 'uniform float uH, uDen, uRoot, uTip; uniform vec3 uRim; varying vec3 vB; varying float vF;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n float tuft = noise3(vB * uDen * 0.22), strand = 0.5 * noise3(vB * uDen) + 0.5 * noise3(vB * uDen * 2.1 + 5.0), grow = 0.45 + 0.75 * tuft; if (vF < 0.08 || strand < mix(0.30, 0.66, uH / grow)) discard; diffuseColor.rgb *= mix(uRoot, uTip, uH) * (0.88 + 0.24 * noise3(vB * uDen * 0.4));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uRim * diffuseColor.rgb * pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.5) * uH;'); }; return m; };

/**
 * sculpt({ parts, bones, cell, soft, material, dent })
 * part:  { ball: r | [rx, ry, rz], at } | { path: [[x,y,z], ...], r: [start, ..., end] } | { box: [hx, hy, hz], round, at }
 *        + turn, color, bone, blend (how far it melts into the parts before it), cut: true (takes away), fur: 0..1, proud (its color wins by this distance), mirror: true (also at -x; bone 'arm_' becomes armL at +x and armR at -x)
 * bones: { name: [x, y, z, 'parent'] }, places in the resting pose
 * bald: [[x, y, z, radius], ...] no hair there: around the eyes
 * returns a group with .bones.name (turn them), .pin(bone, thing, [x, y, z]) and .fur({...})
 */
export function sculpt({ parts, bones = {}, cell = 0.03, soft = 0.06, material = {}, dent, ao = 0.5, paint, bald = [] }) {
  const all = []; for (const p of parts) { const side = (s) => ({ ...p, bone: p.bone?.replace('_', s) }); if (!p.mirror) { all.push(p); continue; } all.push(side('L')); const f = (v) => v && [-v[0], v[1], v[2]]; all.push({ ...side('R'), at: f(p.at), path: p.path?.map(f), turn: p.turn && [p.turn[0], -p.turn[1], -p.turn[2]] }); }
  const F = all.map(form), n = all.length, solid = all.map((p) => !p.cut), K = all.map((p) => p.blend ?? 0.08);
  const field = (x, y, z) => { let d = 1e9; for (let i = 0; i < n; i++) { const q = F[i](x, y, z); d = solid[i] ? smin(d, q, d > 1e8 ? 0 : K[i]) : -smin(-d, q, K[i]); } return dent ? d + dent(x, y, z) : d; };
  // the box around everything
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of all) { if (p.cut) continue; const R = p.path ? Math.max(...[p.r].flat()) : p.box ? hyp(...p.box) : Math.max(...[p.ball ?? 0.1].flat()); for (const q of p.path ?? [p.at ?? [0, 0, 0]]) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], q[c] - R); hi[c] = Math.max(hi[c], q[c] + R); } }
  const S = 4, N = lo.map((l, c) => Math.ceil((hi[c] - l + cell * 6) / cell / S) * S + 1), O = lo.map((l) => l - cell * 3), [nx, ny, nz] = N, V = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), far = cell * S * 1.9;
  for (let k = 0; k < nz; k += S) for (let j = 0; j < ny; j += S) for (let i = 0; i < nx; i += S) { const m = field(O[0] + (i + 1.5) * cell, O[1] + (j + 1.5) * cell, O[2] + (k + 1.5) * cell), skip = Math.abs(m) > far; for (let c = k; c < Math.min(nz, k + S); c++) for (let b = j; b < Math.min(ny, j + S); b++) for (let a = i; a < Math.min(nx, i + S); a++) V[at(a, b, c)] = skip ? m : field(O[0] + a * cell, O[1] + b * cell, O[2] + c * cell); }
  // surface nets: one point in every cell the surface passes, one face for every edge it crosses
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let c = 0, X = 0, Y = 0, Z = 0; const o = at(i, j, k); let s = 0; for (let q = 0; q < 8; q++) if (V[o + (q & 1) + (q >> 1 & 1) * nx + (q >> 2) * nx * ny] < 0) s++; if (!s || s === 8) continue;
    for (let q = 0; q < 8; q++) for (let b = 1; b < 8; b <<= 1) { if (q & b) continue; const w = q | b, u = V[o + (q & 1) + (q >> 1 & 1) * nx + (q >> 2) * nx * ny], v = V[o + (w & 1) + (w >> 1 & 1) * nx + (w >> 2) * nx * ny]; if (u < 0 === v < 0) continue; const f = u / (u - v); X += (q & 1) + (b === 1 ? f : 0); Y += (q >> 1 & 1) + (b === 2 ? f : 0); Z += (q >> 2) + (b === 4 ? f : 0); c++; }
    id[o] = P.length / 3; P.push(O[0] + (i + X / c) * cell, O[1] + (j + Y / c) * cell, O[2] + (k + Z / c) * cell); }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = at(i, j, k), s = V[o] < 0, x = nx, y = nx * ny; if (s !== V[o + 1] < 0) quad(id[o - x - y], id[o - y], id[o], id[o - x], !s); if (s !== V[o + x] < 0) quad(id[o - 1 - y], id[o - 1], id[o], id[o - y], !s); if (s !== V[o + y] < 0) quad(id[o - 1 - x], id[o - x], id[o], id[o - 1], !s); }
  const count = P.length / 3, nor = new Float32Array(count * 3), col = new Float32Array(count * 3), fur = new Float32Array(count), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4), e = cell * 0.4, D = new Float32Array(n), names = Object.keys(bones), colors = all.map((p) => C(p.color ?? '#cccccc')), bi = all.map((p) => Math.max(0, names.indexOf(p.bone ?? names[0])));
  for (let i = 0; i < count; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx, gy, gz;
    for (let r = 0; r < 3; r++) { const d = field(x, y, z); gx = field(x + e, y, z) - field(x - e, y, z); gy = field(x, y + e, z) - field(x, y - e, z); gz = field(x, y, z + e) - field(x, y, z - e); const g = hyp(gx, gy, gz) || 1; gx /= g; gy /= g; gz /= g; if (r < 2) { const m = Math.max(-cell, Math.min(cell, d)); x -= gx * m; y -= gy * m; z -= gz * m; } }
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; nor.set([gx, gy, gz], i * 3);
    let near = 1e9, ins = -1; for (let q = 0; q < n; q++) { D[q] = F[q](x, y, z); if (!solid[q]) { if (Math.abs(D[q]) < cell * 1.2) ins = q; for (let b = 0; b < q; b++) if (solid[b]) D[b] = Math.max(D[b], -D[q]); } } for (let q = 0; q < n; q++) if (solid[q]) { D[q] -= (all[q].proud ?? 0); if (D[q] < near) near = D[q]; }
    if (ins >= 0) for (let q = ins + 1; q < n; q++) if (solid[q] && D[q] < cell * 0.6) ins = -1;
    let W = 0, r = 0, g = 0, b = 0, f = 0; const B = new Map(); for (let q = 0; q < n; q++) { if (!solid[q]) continue; const h = D[q] - near, w = Math.exp(-h / (all[q].edge ?? 0.018)) * (all[q].over ?? 1); W += w; r += colors[q].r * w; g += colors[q].g * w; b += colors[q].b * w; f += (all[q].fur ?? 1) * w; const s = Math.exp(-h / soft); if (s > (B.get(bi[q]) ?? 0)) B.set(bi[q], s); }
    r /= W; g /= W; b /= W; f /= W; if (ins >= 0) { r = colors[ins].r; g = colors[ins].g; b = colors[ins].b; f = 0; }
    if (paint) { const c = paint(x, y, z, { r, g, b, fur: f, n: [gx, gy, gz] }); if (c) ({ r = r, g = g, b = b, fur: f = f } = c); }
    for (const [bx, by, bz, br] of bald) f *= clamp01((hyp(x - bx, y - by, z - bz) / br - 0.95) / 0.45);
    let oc = 0; for (const [h, w] of [[0.8, 0.3], [2, 0.3], [5, 0.25], [10, 0.15]]) { const l = h * Math.max(cell, 0.02); oc += w * clamp01(field(x + gx * l, y + gy * l, z + gz * l) / l); } const k = 1 - ao + ao * oc; col.set([r * k, g * k, b * k], i * 3); fur[i] = f;
    const top = [...B].sort((a, c) => c[1] - a[1]).slice(0, 4), T = top.reduce((a, c) => a + c[1], 0); top.forEach(([q, w], c) => { si[i * 4 + c] = q; sw[i * 4 + c] = w / T; });
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.setAttribute('furry', new THREE.BufferAttribute(fur, 1)); G.setIndex(I);
  const group = new THREE.Group(), M = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, ...material }); group.geometry = G; group.bones = {}; group.material = M;
  if (!names.length) { const m = new THREE.Mesh(G, M); m.castShadow = m.receiveShadow = true; group.add(m); group.body = m; group.make = (mat) => new THREE.Mesh(G, mat); }
  else {
    G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); const L = names.map((q) => { const b = new THREE.Bone(); b.name = q; group.bones[q] = b; return b; });
    names.forEach((q, i) => { const [x, y, z, up] = bones[q], o = up ? bones[up] : [0, 0, 0]; L[i].position.set(x - o[0], y - o[1], z - o[2]); L[i].userData.rest = L[i].position.clone(); (up ? group.bones[up] : group).add(L[i]); }); group.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(L); group.make = (mat) => { const m = new THREE.SkinnedMesh(G, mat); m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; return m; }; const m = group.make(M); m.castShadow = m.receiveShadow = true; group.add(m); group.body = m;
  }
  group.pin = (bone, thing, p = [0, 0, 0]) => { const o = bones[bone]; thing.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); group.bones[bone].add(thing); return thing; };
  /** hair: many thin layers. length in units, density = hairs per unit, comb = where the tips lean */
  group.fur = ({ length = 0.06, density = 60, layers = 14, comb = [0, -0.5, -0.3], root = 0.45, tip = 1.25, rim = '#ffffff', rimPower = 0.25 } = {}) => {
    const hair = hairs({ length, density, comb, root, tip, rim, rimPower });
    for (let i = 1; i <= layers; i++) { const m = group.make(hair(i / layers)); m.receiveShadow = true; group.add(m); } return group;
  };
  return group;
}

/** an eye that looks along +z: .look(x, y) in radians, .lids(top, bottom, tilt) 0 open to 1 closed, .pupil(size) */
export function eye({ size = 0.1, iris = '#7a4a1e', white = '#fdf8f0', skin = '#b4491f', pupil = 0.5, irisSize = 0.62, slit = 1, fuzz } = {}) {
  const g = new THREE.Group(), ball = new THREE.Group(), u = { uIris: U(C(iris)), uWhite: U(C(white)), uP: U(pupil), uR: U(irisSize), uS: U(slit) }, m = new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE = normalize(position);'); s.fragmentShader = NOISE + 'uniform vec3 uIris, uWhite; uniform float uP, uR, uS; varying vec3 vE;\n' + s.fragmentShader.replace('#include <color_fragment>', 'float a = acos(clamp(vE.z, -1.0, 1.0)) / uR, w = atan(vE.y, vE.x), pr = length(vec2(vE.x / uS, vE.y)) / sin(uR); vec3 i = uIris * (0.55 + 0.9 * noise3(vec3(cos(w) * 7.0, sin(w) * 7.0, a * 2.0))) * mix(1.5, 0.8, a) * (1.0 + 0.7 * smoothstep(0.2, -0.8, vE.y / uR)); i = mix(i, uIris * 0.12, smoothstep(0.80, 0.98, a)); i = mix(vec3(0.004), i, smoothstep(uP - 0.04, uP + 0.04, pr)); diffuseColor.rgb = mix(i, uWhite, smoothstep(0.97, 1.04, a));'); };
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(size, 48, 32), m)); g.add(ball); const glint = new THREE.Mesh(new THREE.SphereGeometry(size * 0.13, 16, 12), new THREE.MeshBasicMaterial({ color: C('#ffffff').multiplyScalar(1.6) })), small = glint.clone(); glint.position.set(-0.30, 0.38, 0.88).multiplyScalar(size); small.scale.setScalar(0.5); small.position.set(0.32, -0.26, 0.92).multiplyScalar(size); g.add(glint, small);
  const L = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.9, side: THREE.DoubleSide }), half = new THREE.SphereGeometry(size * 1.09, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), top = new THREE.Mesh(half, L), low = new THREE.Mesh(half, L), a = new THREE.Group(); a.add(top, low); g.add(a); top.castShadow = true;
  if (fuzz) { const n = half.attributes.position.count, k = C(skin); half.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [k.r, k.g, k.b][i % 3]), 3)); half.setAttribute('furry', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => clamp01(half.attributes.position.getY(i) / size * 5)), 1)); const make = hairs({ length: size * 0.16, density: 9 / size, comb: [0, -0.2, 0.9], root: 0.55, tip: 1.2, rim: '#ffffff', rimPower: 0.3, ...fuzz }); for (const l of [top, low]) for (let i = 1; i <= 7; i++) l.add(new THREE.Mesh(half, make(i / 7))); }
  g.look = (x, y) => { ball.rotation.set(-y, x, 0, 'YXZ'); }; g.pupil = (p) => { u.uP.value = p; }; g.lids = (t, b = 0, tilt = 0) => { top.rotation.x = -1.05 + t * 1.12 * 1.35; low.rotation.x = Math.PI + 1.05 - b * 1.12; glint.visible = small.visible = t < 0.55; a.rotation.z = tilt; }; g.lids(0); return g;
}

/** cloth that flies: ribbon({ length, width, color, stripes }), then .shape(t, (s, t) => [x, y, z]) with s from 0 (fixed) to 1 (free end) */
export function ribbon({ width = 0.12, color = '#1f8f8a', stripe, steps = 40, thick = 0.012 } = {}) {
  const g = new THREE.BufferGeometry(), n = steps + 1, P = new Float32Array(n * 4 * 3), I = [], col = new Float32Array(n * 4 * 3), a = C(color), b = C(stripe ?? color); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) (stripe && (i % 10 > 6) ? b : a).toArray(col, (i * 4 + k) * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); for (let i = 0; i < steps; i++) for (let k = 0; k < 4; k++) { const p = i * 4 + k, q = i * 4 + (k + 1) % 4; I.push(p, q, p + 4, q, q + 4, p + 4); } g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.shape = (t, f, up = [0, 1, 0]) => { const pts = Array.from({ length: n }, (_, i) => vec(f(i / steps, t))), U1 = vec(up); for (let i = 0; i < n; i++) { const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), s = U1.clone().addScaledVector(d, -U1.dot(d)).normalize(), o = d.clone().cross(s), w = width / 2 * (1 + 0.15 * i / steps); [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([p, q], k) => pts[i].clone().addScaledVector(s, p * w).addScaledVector(o, q * thick / 2).toArray(P, (i * 4 + k) * 3)); } g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }; return m;
}
