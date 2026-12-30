#!/usr/bin/env bash
# One-time setup: everything goes into $FILM_HOME (default ~/.cache/making-3d-films). Safe to run again.
set -euo pipefail
SKILL="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; export FILM_HOME="${FILM_HOME:-$HOME/.cache/making-3d-films}"; mkdir -p "$FILM_HOME/voice"
for c in node npm python3 ffmpeg curl; do command -v $c >/dev/null || { echo "MISSING: $c. Install it, then run setup again."; exit 1; }; done
case "$(ffmpeg -hide_banner -filters 2>/dev/null)" in *" ass "*) ;; *) false ;; esac || { echo "MISSING: this ffmpeg has no 'ass' filter (libass), needed for captions."; exit 1; }
cp "$SKILL/package.json" "$FILM_HOME/package.json"; (cd "$FILM_HOME" && npm install --no-audit --no-fund --silent)
[ -x "$FILM_HOME/venv/bin/python" ] || python3 -m venv "$FILM_HOME/venv"
"$FILM_HOME/venv/bin/python" -m pip install -q --disable-pip-version-check -r "$SKILL/requirements.txt"
base=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
for f in kokoro-v1.0.onnx voices-v1.0.bin; do [ -s "$FILM_HOME/voice/$f" ] || { echo "downloading $f"; curl -fL --retry 4 --no-progress-meter -o "$FILM_HOME/voice/$f.part" "$base/$f"; mv "$FILM_HOME/voice/$f.part" "$FILM_HOME/voice/$f"; }; done
if [ -z "$(bash "$SKILL/scripts/film" browser)" ]; then (cd "$FILM_HOME" && npx playwright-core install chromium-headless-shell chromium); fi
echo "READY: $FILM_HOME"; echo "browser: $(bash "$SKILL/scripts/film" browser || true)"
