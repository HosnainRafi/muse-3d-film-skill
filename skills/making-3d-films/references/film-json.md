# film.json

```json
{
  "title": "The Lamp",
  "size": [1920, 1080],
  "voice": "af_heart", "lang": "en-us", "speed": 0.88,
  "say": { "Io": "Eye-oh" },
  "music": { "key": "D", "tempo": 70, "seed": 4 },
  "shots": [
    { "id": "night", "lead": 2.2, "tail": 4.6, "mood": "alone",
      "lines": ["Somebody left a light on."],
      "card": ["THE LAMP", "A very short film"],
      "sounds": [{ "kind": "waves" }] },
    { "id": "dawn", "lead": 1.0, "tail": 5, "mood": "end", "cut": "soft",
      "lines": ["And in the morning, everyone comes home."], "place": ["FIRST LIGHT", "6 May 1911"] }
  ]
}
```

## The film

| Field | Default | Meaning |
|---|---|---|
| `size` | 1920 x 1080 | Tall films: `[1080, 1920]`. Captions adapt |
| `fps`, `samples` | 24, 5 | Pictures a second; quality of each picture (4 fast, 8 fine) |
| `voice`, `lang`, `speed` | af_heart, en-us, 0.88 | See below. 0.85 calm, 1.0 brisk. `"voice": "none"`: captions and music, nobody speaks |
| `say` | {} | What is written → what is spoken. Use it for names, symbols, years that are read wrongly |
| `captions` | true | false: none |
| `font` | Inter | Any installed font. Other scripts need a font that has them, for example Noto Sans Bengali |
| `music` | D, 70, 1 | `key`, `tempo` (55 slow to 90), `seed` (another number: another theme), `level` (0: no music) |

## Each shot

| Field | Default | Meaning |
|---|---|---|
| `id` | needed | The name of the function in scenes.js: letters, digits, `_` |
| `lines` | [] | Sentences, spoken and captioned. Write them as they should be read on screen |
| `lead`, `gap`, `tail` | 0.6, 0.6, 0.8 | Silence before, between and after the lines, in seconds |
| `atleast` | 0 | Shortest length; needed for shots without lines |
| `mood` | as before | alone, tender, hope, wonder, power, tense, sad, still, heart, end, none |
| `cut` | fade | How this shot begins: `hard`, `fade` (short dip to black) or `soft` (longer) |
| `card` | none | Title and optional second line after the last word. Needs a `tail` of 4 or more. `cardx`, `cardy`: its centre, 0 to 1 from the left and top (0.5, 0.32) |
| `place` | none | Small label at the top left: name and optional date. `placeat`: seconds from the start |
| `sounds` | [] | `kind`, `at`, `for`, `level`. Kinds: rumble, whoosh, wind, waves, sparkle, bell, heartbeat, click, rain, drone, engine (small plane), roar (giant animal), snap (jaws, a heavy door) |

After any change to lines or lengths run `film voice` again, then `film score`.

## Voices

English (`en-us`): af_heart (warm), af_bella, af_nicole (whispering), am_michael, am_fenrir. British (`en-gb`): bf_emma, bm_george. Spanish (`es`): ef_dora, em_alex. French (`fr-fr`): ff_siwis. Hindi (`hi`): hf_alpha, hm_omega. Italian (`it`): if_sara, im_nicola. Portuguese (`pt-br`): pf_dora, pm_alex. English is the best by far; let the user hear a sentence of any other before the full film.
