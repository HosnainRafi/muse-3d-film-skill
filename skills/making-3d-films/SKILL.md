---
name: making-3d-films
description: Use when the user asks for an animated video, 3D animation, short film, explainer, documentary, story or educational video with narration, music or captions, from an idea, topic or script. Also for cartoon characters, creatures, silent 3D loops and single 3D scenes. Works offline with code only, without video-model credits or API keys. Not for editing existing footage or for photoreal people.
---

# Making 3D films

You write the words and the scenes; the scripts here do the rest: a voice, an original score, captions, rendering and the final mp4. A film is a folder with two files you write:

- `film.json`: shots in order, with the narration, mood, sounds and titles of each. Fields: [references/film-json.md](references/film-json.md)
- `scenes.js`: one exported function per shot, drawn with three.js. Parts, camera and light: [references/scenes.md](references/scenes.md)
- Films with a hero, an animal or a monster: [references/characters.md](references/characters.md)

`SKILL` below means the folder that holds this file. Use its absolute path.

## Setup, once per computer

```bash
bash SKILL/scripts/setup.sh      # about 700 MB, needs node, npm, python3, ffmpeg, curl and internet
```

It ends with `READY`. If it stops with `MISSING`, install that program and run it again.

## The order of work

Do the steps in this order; each one is cheap compared with the next.

1. **Agree on the film.** Topic, length, language, wide (1920x1080) or tall (1080x1920). If the user left these open, choose and say what you chose. Tell them the render takes minutes to hours.
2. **Check the facts** of anything educational against real sources before writing it down. Leave out what you cannot confirm. Keep the links for your final message.
3. **Write the narration.** `bash SKILL/scripts/film new DIR`, then replace the shots in `film.json`. About 125 spoken words fill one minute, less when it is emotional: 3 minutes is 300 to 350 words and 12 to 18 shots.
4. **Voice first, pictures after.** `film voice DIR` fixes the length of every shot. Scenes get `seconds` and `lines` (start and end of each sentence), so motion can land on a word.
5. **Write `scenes.js`, one shot at a time.** After each: `film stills DIR shot:1,4,7`, then **open the sheet and look at it**. Fix what you see before the next shot. Most shots need two or three rounds.
6. **Whole film, rough:** `film animatic DIR`. Look at every sheet. Fix each `JUMP`, `very dark` and `almost nothing moves`, or know why it is meant.
7. **Music:** `film score DIR`.
8. **Final pictures:** `film render DIR` in the background. It prints the minutes left. If it stops, run the same command again: it continues.
9. **Put together and test:** `film build DIR`, then `film check DIR`. Open the check sheet. Every line should say `ok`.
10. **Deliver** `film.mp4` and `film-small.mp4` (for phones), with the sources and what is simplified or invented in the pictures.

`film` is `bash SKILL/scripts/film`; `film --help` lists all options.

## What makes it good

- **One idea per shot, one thing to look at.** Something moves in every shot, and the camera moves slowly, in one direction.
- **Change the scale.** Wide, then close, then wide. Never two shots with the same framing in a row.
- **Let it breathe.** Give the first shot a `lead` of 2 to 4 seconds and the last a `tail` of 5 to 7. The strongest line gets silence after it.
- **An emotional arc in `mood`:** for example alone, hope, wonder, still, heart, end. Put `still` just before `heart`.
- **Light with one clear direction.** One `sun`, weak `fill`. Dark scenes need one bright thing.
- **Keep the lower fifth calm:** captions sit there.

## When something is wrong

| You see | Do |
|---|---|
| `ERROR in shot ...` | The message is the browser's own. Fix `scenes.js`, run `stills` for that shot |
| White, washed-out picture | Lower `grade.exposure`, then `bloom` |
| Black picture | Is there a `stage.sun`? Is the camera inside something? Is `at` right? |
| Object floats or sinks | Take the height from the same function that made the ground |
| Flicker between pictures | Something uses `Math.random` or keeps state. Everything must depend on `t` only |
| Dotted blur | Smaller `aperture`, or more `samples` |
| The voice says a name wrong | `"say": {"Io": "Eye-oh"}` in film.json; the caption keeps the right spelling |
| Render says the scenes changed | `film render DIR shot --redo` for the shots you changed |
| Too slow | `--size 1280x720`, or `--samples 4`. With a graphics card: `FILM_GPU=1` |
| Command time limit | Run `render` in the background and look at its output now and then |

## Honest limits

It draws objects, landscapes, sea, sky, space, machines and furry cartoon creatures well. Realistic people do not work: say so and suggest an animal, a creature, or a story told through things and places. There is no lip sync: a narrator speaks. The voice speaks only the languages listed in film-json.md. For any other language set `"voice": "none"`: the lines appear as captions, timed for reading, over the music.
