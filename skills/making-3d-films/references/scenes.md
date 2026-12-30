# scenes.js

Working examples to copy from: `examples/lighthouse/scenes.js` (a complete film: sea, island, building, glass, boats) and `examples/gallery/scenes.js` (planets, rings, forest, mist, rocket with smoke, all materials), `examples/pip/` (a cartoon chase with two furry characters, a plane and a sea of clouds).

```js
import { THREE, vec, mix, ramp, settle, path, rng } from 'film/studio.js';
import * as kit from 'film/kit.js';

export function night(stage, { seconds, lines }) {      // same name as the shot's id
  const sky = stage.backdrop(kit.sky('night'), 0.5);    // 1. what is behind everything, and how much it lights the scene
  stage.sun({ from: [-0.5, 0.6, 0.4], power: 1, reach: 12 });   // 2. one main light
  const ball = stage.add(kit.mesh(new THREE.SphereGeometry(1), kit.surface('foil', '#e2a23a')));   // 3. things
  return {
    update(t, u) { ball.rotation.y = t * 0.2; },        // t: seconds in the shot, u: 0 to 1. Called often and out of order
    camera: (t, u) => ({ from: mix([4, 1, 6], [3, 1.4, 5], u), at: [0, 0, 0], fov: 40, focus: [0, 0, 1], aperture: 0.03 }),
    grade: { exposure: 1, bloom: 0.3, warmth: 0.1 },
  };
}
```

**The one law: a picture depends on `t` only.** No `Math.random` (use `rng(seed)`), no clock, no adding up from picture to picture. Write `x = speed * t`, never `x += speed`.

## Stage

| Call | Notes |
|---|---|
| `stage.backdrop(sky, reflect)` | `reflect` 0 to 1: light and mirror images from the sky. Use 0.05 to 0.15 in space |
| `stage.far.add(kit.stars(stage, { upper: true }))` | Stars on top of a night sky |
| `stage.sun({ from, color, power, around, reach, soft, shadows })` | `reach`: half the width that gets shadows. Small = sharp. Turn `shadows` off in space |
| `stage.fill({ sky, ground, power })` | 0.2 to 0.7. Too much makes everything flat |
| `stage.lamp({ at, color, power, reach })` | Point light. Needs 5 to 300, by distance |
| `stage.add(...)` | Returns the first thing |

## Camera

`from` and `at` are positions. `fov`: 24 to 35 portrait, 40 to 50 normal, 60 wide. `focus` (point or distance) with `aperture` (about 1 % of the distance) blurs the rest. `roll` in radians.

Timing: `ramp(a, b, t)` goes 0 to 1 between two moments, softly. `settle(u)` starts at once and calms down. `mix(a, b, k)` works on numbers and lists. `path([[0, [x,y,z]], [3, [...]], ...])(t)` is a smooth route. To act on a word: `ramp(lines[1].start, lines[1].start + 1, t)`.

## Parts in kit.js

- `sky('day' | 'dawn' | 'dusk' | 'storm' | 'night', { sun, clouds, horizon, zenith })`: `sun` is a direction; give `stage.sun` a similar `from`. In `update`: `sky.drift(t)`.
- `stars(stage, { milkyWay, seed, tilt, tint })`: deep space.
- `ocean(stage, sky, { waves, color, lights })`, and `swell(x, z, t, waves)` for the height of boats. Adds itself.
- `terrain({ size, height: (x, z) => y, color: (x, y, z, slope) => '#...' })`, `rock(seed)`, `tree('pine' | 'round', seed)`, `scatter(geometry, material, count, (i, r) => ({ at, size, turn }) or null)`.
- `planet(stage, { kind: 'earth' | 'gas' | 'rock' | 'lava' | 'ice', radius, colors, cities, spot, seed })`, `rings(stage, { inner, outer })`: put both in one group and tilt the group. Planets are invented, not maps: for the real Earth load a picture from the project folder.
- `surface('paint' | 'metal' | 'polished' | 'foil' | 'stone' | 'wood' | 'fabric' | 'clay' | 'glass' | 'ice', color, { repeat })`, `glowing(color, power)`.
- `mesh(geometry, material, [x, y, z], { turn, scale, shadow })`, `lathe([[radius, height], ...])` for anything round (bottles, towers, rockets), `tube(points, radius)` for cables and rails.
- `puffs(stage, { count, color, shade, at: (i, t, r) => ({ at, size, alpha }) or null })`: smoke, steam, mist, snow. Work out each puff's age from `t`. Adds itself.
- `halo(color, size, at, power)`: glow around a lamp. `beam({ length, start, end, power })`: shaft of light along +z.
- `noise(x, y, z)`, `fbm(x, y, z)`: smooth random values, 0 to 1.

Everything in three.js works too, also `three/addons/...`. Files in the project folder load as `/project/name.png` (use `await` in an `async` shot). Only use pictures and models the user may publish.

## Building things that look real

1. Look up what the object really looks like. Name its 5 to 10 parts, build each from a simple form, sizes in the right proportion.
2. Real things have thickness, gaps, edges and small parts: rims, bolts, struts. Bevel with `RoundedBoxGeometry` or a `lathe` profile.
3. Two or three materials, one accent colour.
4. Put something near the camera and something far away: depth sells the scale.
5. Many small copies (`scatter`, InstancedMesh) beat one big detailed thing.

## Look for, in every sheet

Can you tell what it is in one second? Is the main thing clear of the frame edge and the captions? Is anything cut by the ground, floating, or passing through something? Pure white or pure black areas? Do the shots differ from each other?
