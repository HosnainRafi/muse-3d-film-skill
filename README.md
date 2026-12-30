# 3D films, made by Muse

A skill that lets Muse turn a sentence into a narrated 3D animated film: story, voice, original music, sound effects, captions and a finished mp4. Everything is computed on your own computer. No video model, no credits, no API key.

![Pictures from the example film](media/lighthouse.jpg)

*The example film in this repository. Every picture is drawn with code.*

## Install in Muse Code

You need Node 20 or newer, Python 3.10 or newer, `ffmpeg` and `curl`.

```bash
git clone https://github.com/HosnainRafi/muse-3d-film-skill
muse plugins install ./muse-3d-film-skill
muse plugins approve making-3d-films
```

Start a new Muse session and ask:

> Make a 2 minute emotional and educational film about how a star is born. English narration, wide.

The first time, Muse runs the setup. It downloads about 700 MB (three.js, a free voice model, a browser if you have none) to `~/.cache/making-3d-films`.

The skill is a normal `SKILL.md` folder, so other agents that read that format can use `skills/making-3d-films` too.

## Try it without an agent

```bash
S=skills/making-3d-films/scripts
bash $S/setup.sh
bash $S/film new my-film          # a small working film
bash $S/film voice my-film
bash $S/film score my-film
bash $S/film render my-film --size 1280x720
bash $S/film build my-film        # my-film/film.mp4
bash $S/film check my-film
```

A processor alone is enough. A 3 minute Full HD film can take one to several hours; with a graphics card set `FILM_GPU=1`. A stopped render continues where it was.

## What is inside

| | |
|---|---|
| `SKILL.md` | How Muse works through a film, step by step |
| `engine/studio.js` | The camera: smooth edges, motion blur, depth of field, soft shadows, glow, film look |
| `engine/sculpt.js` | Characters: soft bodies with bones, fur, eyes that look and blink, flying cloth |
| `engine/kit.js` | Skies, stars, sea, land, trees, rocks, planets, smoke, light beams, materials |
| `scripts/` | Voice, music, rendering, captions, assembly, checks |
| `examples/` | Two complete short films, and a gallery of all parts |

![The parts](media/gallery.jpg)

![A small red panda pilot and a giant](media/pip.jpg)

It is good at places, objects, nature, machines, space and furry cartoon creatures. Realistic people do not work.

## Built with

[three.js](https://threejs.org) (MIT), [Playwright](https://playwright.dev) (Apache 2.0), [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voice model (Apache 2.0) with [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT), NumPy, SciPy, Pillow and FFmpeg. They are downloaded by the setup and are not part of this repository. The engine, parts, music and scripts were written for this skill.
