// studio.js: a small film camera for three.js.
// Every picture is a pure function of time, so frames can be drawn in any order, by many processes, and again after a crash.
// One picture = the average of N samples. Each sample moves the pixel grid (smooth edges), the clock (motion blur),
// the lens (depth of field) and the sun (soft shadows) by a tiny amount.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export { THREE };

// ---------- small maths
export const vec = (x = 0, y = 0, z = 0) => Array.isArray(x) ? new THREE.Vector3(...x) : x?.isVector3 ? x.clone() : new THREE.Vector3(x, y, z);
export const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
/** 0 before a, 1 after b, a gentle S between. The basic tool for timing. */
export const ramp = (a, b, t) => { const x = clamp01((t - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); };
/** starts at once, settles slowly: good for camera moves that begin on a cut */
export const settle = (x) => 1 - Math.pow(1 - clamp01(x), 3);
/** smooth path through points: path([[0,p0],[2,p1],...])(t) */
export const path = (keys) => (t) => {
  const n = keys.length; if (t <= keys[0][0]) return [...keys[0][1]]; if (t >= keys[n - 1][0]) return [...keys[n - 1][1]];
  let i = 0; while (t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, s = (t - t0) / h, s2 = s * s, s3 = s2 * s;
  const slope = (j, c) => j <= 0 || j >= n - 1 ? 0 : (keys[j + 1][1][c] - keys[j - 1][1][c]) / (keys[j + 1][0] - keys[j - 1][0]);
  return a.map((_, c) => (2 * s3 - 3 * s2 + 1) * a[c] + (s3 - 2 * s2 + s) * h * slope(i, c) + (3 * s2 - 2 * s3) * b[c] + (s3 - s2) * h * slope(i + 1, c));
};
/** repeatable random numbers; never use Math.random in a scene */
export const rng = (seed = 1) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const radical = (i, base) => { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; };

const FINISH = /* glsl */`
uniform sampler2D tFilm; uniform vec2 uSize; uniform float uExposure, uVignette, uGrain, uWarmth, uSaturation, uContrast, uFrame; varying vec2 vUv;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 c) { return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec3 c = texture2D(tFilm, vUv).rgb * uExposure; vec2 p = (vUv - 0.5) * vec2(uSize.x / uSize.y, 1.0);
  c *= 1.0 - uVignette * smoothstep(0.25, 1.15, length(p));
  c *= mix(vec3(1.0), vec3(1.10, 1.0, 0.86), uWarmth);
  float peak = max(c.r, max(c.g, c.b)); c = mix(c, vec3(peak), 0.45 * smoothstep(1.2, 7.0, peak));   // very bright things turn white, not neon
  c = film(c * 0.80); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, uSaturation); c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float g = h(gl_FragCoord.xy + uFrame * 17.17) + h(gl_FragCoord.xy + 91.7 + uFrame * 5.31) - 1.0; c += g * (uGrain * (1.0 - 0.6 * l) + 0.004);
  gl_FragColor = vec4(c, 1.0); }`;
const QUAD = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Stage {
  constructor(o) {
    Object.assign(this, { width: 960, height: 540, fps: 24, seconds: 5, samples: 4 }, o);
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(this.width, this.height, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.toneMapping = THREE.NoToneMapping;
    document.body.appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.far = new THREE.Scene(); this.lens = new THREE.PerspectiveCamera(40, this.width / this.height, 0.05, 6000);
    this.sunFrom = vec(0.5, 0.6, 0.6).normalize(); this.sunSoft = 0.012; this.tracked = [];
    const T = (type) => new THREE.WebGLRenderTarget(this.width, this.height, { type, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: type === THREE.HalfFloatType });
    this.one = T(THREE.HalfFloatType); this.sum = T(THREE.FloatType);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.3, 0.6, 1.0);
    this.addQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tOne: { value: this.one.texture }, uK: { value: 1 } }, vertexShader: QUAD, fragmentShader: 'uniform sampler2D tOne; uniform float uK; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(tOne, vUv).rgb, vec3(60.0)) * uK, 1.0); }', blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false }));
    this.endQuad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tFilm: { value: this.sum.texture }, uSize: { value: new THREE.Vector2(this.width, this.height) }, uExposure: { value: 1 }, uVignette: { value: 0.35 }, uGrain: { value: 0.02 }, uWarmth: { value: 0 }, uSaturation: { value: 1.05 }, uContrast: { value: 0.15 }, uFrame: { value: 0 } }, vertexShader: QUAD, fragmentShader: FINISH, depthTest: false, depthWrite: false }));
  }
  add(...things) { this.scene.add(...things); return things[0]; }
  /** the main light. from: direction it shines from; around/reach: the part of the scene that gets shadows */
  sun({ from = [0.5, 0.6, 0.6], color = '#fff3e0', power = 3, around = [0, 0, 0], reach = 12, soft = 0.012, shadows = true } = {}) {
    const L = this.key = new THREE.DirectionalLight(color, power); this.sunFrom.copy(vec(from)).normalize(); this.sunSoft = soft; this.sunAround = vec(around); this.sunReach = reach;
    L.castShadow = shadows; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -0.0006; L.shadow.normalBias = reach / 500; const c = L.shadow.camera; c.left = c.bottom = -reach; c.right = c.top = reach; c.near = 0.1; c.far = reach * 8; this.scene.add(L, L.target); return L;
  }
  /** soft light from everywhere */
  fill({ sky = '#8fb3ff', ground = '#3a3028', power = 0.5 } = {}) { const L = new THREE.HemisphereLight(sky, ground, power); this.scene.add(L); return L; }
  lamp({ at = [0, 1, 0], color = '#ffb35c', power = 20, reach = 0, shadows = false } = {}) { const L = new THREE.PointLight(color, power, reach); L.position.copy(vec(at)); L.castShadow = shadows; this.scene.add(L); return L; }
  /** put a sky (kit.sky, kit.stars) behind everything; reflect: how strongly it lights and mirrors in the scene */
  backdrop(thing, reflect = 0.6) { this.far.add(thing); this.reflect = Math.max(this.reflect ?? 0, reflect); this.envDirty = true; return thing; }
  /** things from the kit that must know the time or the camera */
  track(thing) { this.tracked.push(thing); return thing; }

  begin(shot) {
    this.shot = shot; const g = { exposure: 1, bloom: 0.3, bloomFrom: 1.0, bloomSize: 0.6, vignette: 0.35, grain: 0.02, warmth: 0, saturation: 1.05, contrast: 0.15, ...shot.grade }, u = this.endQuad.material.uniforms; this.grade = g;
    u.uExposure.value = g.exposure; u.uVignette.value = g.vignette; u.uGrain.value = g.grain; u.uWarmth.value = g.warmth; u.uSaturation.value = g.saturation; u.uContrast.value = g.contrast;
    this.bloom.strength = g.bloom; this.bloom.radius = g.bloomSize; this.bloom.threshold = g.bloomFrom / g.exposure;
    if (this.envDirty) { this.renderer.autoClear = true; const p = new THREE.PMREMGenerator(this.renderer); this.scene.environment = p.fromScene(this.far, 0, 0.1, 9000).texture; this.scene.environmentIntensity = this.reflect; this.renderer.autoClear = false; p.dispose(); }
    // shadows and light tables are only complete after a first pass, so the first real picture is never the first one drawn
    const n = this.samples; this.samples = 1; this.draw(0); this.draw(0); this.samples = n;
  }
  aim(t, i) {
    const c = this.shot.camera(t, t / this.seconds), cam = this.lens, from = vec(c.from), at = vec(c.at); cam.fov = c.fov ?? 40; cam.near = c.near ?? 0.05; cam.far = c.far ?? 6000;
    cam.up.set(0, 1, 0); cam.position.copy(from); cam.lookAt(at); if (c.roll) cam.rotateZ(c.roll); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const e = cam.projectionMatrix.elements, jx = (radical(i + 1, 2) - 0.5) * 2 / this.width, jy = (radical(i + 1, 3) - 0.5) * 2 / this.height;
    const flat = cam.projectionMatrix.clone(); flat.elements[8] += jx; flat.elements[9] += jy; this.flat = flat;
    const blur = c.aperture ?? 0, d = c.focus === undefined ? from.distanceTo(at) : typeof c.focus === 'number' ? c.focus : Math.max(0.01, vec(c.focus).sub(from).dot(cam.getWorldDirection(vec())));
    if (blur && this.samples > 1) { const a = i * 2.399963, q = blur * Math.sqrt((i + 0.5) / this.samples), dx = Math.cos(a) * q, dy = Math.sin(a) * q; cam.translateX(dx); cam.translateY(dy); e[8] = -e[0] * dx / d; e[9] = -e[5] * dy / d; }
    e[8] += jx; e[9] += jy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  }
  draw(frame) {
    const r = this.renderer, t0 = frame / this.fps, N = this.samples, shutter = (this.shot.shutter ?? 0.5) / this.fps; r.setClearColor(0x000000, 1); r.setRenderTarget(this.sum); r.clear();
    for (let i = 0; i < N; i++) {
      const t = N > 1 ? t0 + shutter * ((i * 0.618034) % 1 - 0.5) : t0, tt = Math.max(0, t); this.shot.update?.(tt, tt / this.seconds); this.aim(tt, i);
      if (this.key) { const a = i * 2.399963, q = this.sunSoft * Math.sqrt((i + 0.5) / N), s = this.sunFrom, x = vec(0, 1, 0.01).cross(s).normalize(), y = s.clone().cross(x), d = s.clone().addScaledVector(x, Math.cos(a) * q).addScaledVector(y, Math.sin(a) * q); this.key.target.position.copy(this.sunAround); this.key.position.copy(this.sunAround).addScaledVector(d, this.sunReach * 4); }
      for (const k of this.tracked) k.tick(tt, this);
      r.setRenderTarget(this.one); r.clear();
      if (this.far.children.length) { const cam = this.lens, keep = cam.projectionMatrix.clone(), p = cam.position.clone(); cam.projectionMatrix.copy(this.flat); cam.projectionMatrixInverse.copy(this.flat).invert(); cam.position.set(0, 0, 0); cam.updateMatrixWorld(); r.render(this.far, cam); cam.projectionMatrix.copy(keep); cam.projectionMatrixInverse.copy(keep).invert(); cam.position.copy(p); cam.updateMatrixWorld(); r.clearDepth(); }
      r.render(this.scene, this.lens); this.addQuad.material.uniforms.uK.value = 1 / N; r.setRenderTarget(this.sum); this.addQuad.render(r);
    }
    if (this.grade.bloom > 0) this.bloom.render(r, null, this.sum, 0, false);
    this.endQuad.material.uniforms.uFrame.value = frame % 997; r.setRenderTarget(null); r.clear(); this.endQuad.render(r);
  }
}
