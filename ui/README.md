# Private Transcription

Private transcription in the browser: drop an audio or video file, get a transcript or subtitles back. Whisper runs on your device; the file is never uploaded.

![The Cube](og.png)

## Try It

`https://product.august.style/private-transcription/prototype`

## How It Works

The interface is a 3×3×3 wireframe cube. Colored blocks are buttons; plain blocks are not.

  - **Idle**: four colored blocks. Upload (blue, top-right) opens the file picker, and so does any plain block; a file can also be dropped anywhere on the page. About (vermilion) and Formats (chartreuse) open info cards. The Docker build (amber, ◇) opens a card on where this began, with its GitHub link. It runs the Base model on a computer and Tiny on a phone or tablet, transcribing, with the language detected; on a phone or tablet the model runs on the CPU, and a video over 300 MB is turned away with a word.
  - **Processing**: a file starts at once: Base (Tiny on a phone), transcribing, the language detected. The blocks scatter and lock home as real progress comes in, and the transcript decodes from glyphs into words as Whisper works.
  - **Result**: the timestamped transcript, Copy, and download buttons for `.txt`, `.md`, `.srt`, and `.json`. Nothing downloads by itself.

## Under the Hood

  - transformers.js 3.7.1 in a Web Worker, WebGPU with a WASM fallback (`worker.js`).
  - Models: a computer runs Base (~80 MB), a phone or tablet Tiny (~40 MB): Base on a phone's CPU, beside a long video, was more than iOS gives a tab. `engine.js` `MODELS` also knows Small (~240 MB), Medium (~500 MB), and Large v3 (as large-v3-turbo, ~460 MB), with nothing on the page to pick them since v0.2. On a phone or tablet the model runs on the CPU; elsewhere on WebGPU when the browser has it. A repetition penalty and a no-repeat rule keep it from looping on long clips (`worker.js`).
  - Audio is decoded on-device with Web Audio, with an ffmpeg.wasm fallback for formats the browser can't decode (`engine.js`).
  - Auto-detect reads the first 30 seconds and picks the most likely language (`worker.js`).
  - Outputs are built by `formats.js`, a port of `../app/formats.py`. The `.md`, `.srt`, and `.txt` match the Docker tool; the `.json` omits three per-segment stats (`engine.js` `buildResult` comment).
  - 28 accepted extensions, the same list as the Docker tool (`index.html` `EXTS`, `app/transcribe.py` `AUDIO_EXTS`).
  - No build step, no backend, no analytics.

## Files

  - `index.html`: the whole UI, a template plus a component class.
  - `support.js`: the generated component runtime. Don't edit it.
  - `engine.js`: decodes audio and drives the Whisper worker; returns a whisper-shaped result.
  - `worker.js`: Whisper in a Web Worker, with progress reporting and language detection.
  - `formats.js`: the `.md`, `.srt`, `.txt`, and `.json` builders.
  - `vendor/ffmpeg/`: the small same-origin ffmpeg glue. The ~30 MB core loads from the CDN.
  - `fonts/`: self-hosted IBM Plex Mono, weights 400 and 500.
  - `gear.svg`: the former Settings icon (v0.1), kept for the dials' code, which no block opens now.
  - `favicon.svg` and `og.png`: the tab icon and the social preview.
  - `vercel.json`: serves the page at `/private-transcription/prototype`.

## Design

  - Ground `#29292C`, ink `#F6F6F6`, hairlines `rgba(246,246,246,.13)`.
  - Blue `#2A7B9B` marks structure: the ghost outline, the dimension line, timestamps. Red `#C70039` is the one moving mark, the processing status ticks.
  - Block colors: upload blue (edges `#0F4A6B`), about vermilion `#FF5733`, the Docker build amber `#FFC300`, formats chartreuse `#ADD45D`.
  - Dial hues (the v0.1 Settings screen, which no block opens now): accuracy teal `#00BAAD`, task amber `#FFC300`, language green `#56C785`.
  - Type: the system font for prose, IBM Plex Mono for annotations, self-hosted in `fonts/`.
  - `prefers-reduced-motion` turns off the scatter, sway, shuffles, hover nudge, and shimmer.

## Run Locally

The page sets `<base href="/private-transcription/prototype/">`, so serve it at that path:

```bash
mkdir -p /tmp/cube-serve/private-transcription
ln -sfn "$PWD/ui" /tmp/cube-serve/private-transcription/prototype
cd /tmp/cube-serve && python3 -m http.server 8000
# open http://localhost:8000/private-transcription/prototype/
```

## Deploy

The Vercel project `private-transcription`, Root Directory `ui`, production branch `dev`, protection off. `vercel.json` redirects `/` to the page and serves it at `/private-transcription/prototype`.

## History

Designed in Claude Design in July 2026 and hand-wired to real Whisper in Claude Code. `index.html` began as a Claude Design export. As of 2026-11-25 it is edited in code, and the repackage loop is retired. The original handoff is archived at `../assets/docs/archive/v2_0/CUBE_HANDOFF.md`.
