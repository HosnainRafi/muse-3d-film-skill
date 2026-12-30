# Characters

`engine/sculpt.js` makes soft bodies: you list simple forms, they melt together like clay, bones move them, fur grows on them. Copy from `examples/pip/cast.js`: a red panda pilot, a giant, a paw, a plane, a star with a face.

```js
import { sculpt, eye, ribbon } from 'film/sculpt.js';
const g = sculpt({ cell: 0.022, bald: [[0.17, 1.15, 0.29, 0.13], [-0.17, 1.15, 0.29, 0.13]],
  bones: { body: [0, 0.3, 0], head: [0, 0.8, 0, 'body'], jaw: [0, 0.93, 0.12, 'head'], armL: [0.24, 0.62, 0, 'body'], armR: [-0.24, 0.62, 0, 'body'] },
  parts: [
    { ball: [0.29, 0.34, 0.26], at: [0, 0.36, 0], color: '#c2501c', bone: 'body' },
    { ball: [0.46, 0.38, 0.38], at: [0, 1.1, 0], color: '#c2501c', bone: 'head', blend: 0.08 },
    { path: [[0.2, 0.62, 0], [0.44, 0.4, 0.06]], r: [0.1, 0.085], color: '#33180f', bone: 'arm_', mirror: true },   // both arms
    { ball: [0.115, 0.05, 0.16], at: [0, 0.935, 0.42], color: '#5b1a18', cut: true },                                // the mouth
  ] }).fur({ length: 0.058, density: 85, layers: 18 });
const e = eye({ size: 0.128, iris: '#8a4a1e', skin: '#c2501c', fuzz: {} }); g.pin('head', e, [0.168, 1.15, 0.272]);
stage.add(g);   // then in update(t): g.bones.head.rotation.y = ...; e.look(x, y); e.lids(top, bottom, tilt); e.pupil(size)
```

A character looks along +z. Everything that moves is written as a function of `t`, best in one `g.act(t, { joy, fear, look, turn, jaw })`.

## The order

1. One sentence: who is it, what does it want, what is its silhouette? Big head, big eyes, one accent colour.
2. Build it in a folder of its own with one test shot, front and side. `film stills` after every change.
3. Test the feelings: happy, afraid, angry, asleep. They come from lids, brows, ears, pupils and jaw, in this order.
4. Only then the film.

## What goes wrong

| You see | Do |
|---|---|
| Fur over the eyes | `bald: [[x, y, z, radius]]` around each eye; `fur: 0.4` on the brows; move the eye forward |
| Fur on tongue, nose or horns | `fur: 0` on that part |
| A patch in the wrong colour | The part lies too deep: move it out, or `proud: 0.05` |
| Steps at the edge of the fur | More `layers` (18 near, 30 for a giant that fills the picture), shorter `length` |
| Mouth does not close | Turn the jaw a little past its resting place (about -0.3) |
| Blocky or slow | `cell`: about 1/60 of the height near the camera, 1/40 far away |
| Closed eyes like sunglasses | `fuzz: {}` on the eye, `skin` in the colour of the fur |
| White burn next to a small lamp | A lamp near fur needs very little power; move it away from the surface |

Giants: build them small, scale the group by 10 or more, give them slow moves and put something tiny beside them. Set `stage.sunReach` and the shadow camera to their size (see `rise` in the example).

Invent your own characters. Do not copy those of films, games or brands.
