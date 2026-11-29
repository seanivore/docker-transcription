# docker-transcriptions — Project Map

A self-hosted, drop-a-file speech-to-text service: Docker + faster-whisper (OpenAI Whisper). Drop audio/video into `data/uploads/`; get `.md` / `.srt` / `.txt` / `.json` transcripts in `data/transcriptions/`; the source moves to `data/uploads/processed/`. Fully local, private, no API keys, no cost. An in-browser version lives in `ui/` (static, Whisper runs in the visitor's browser).

## Living docs (read these first)
- **Architecture / state / pitfalls** → `assets/docs/AUTO_TRANSCRIBE.md` — the source of truth.
- **Build protocol** → the global `~/.agents/AGENTS.md` (not in this repo).
- **Browser version** → `ui/README.md`. The original plan is archived at `assets/docs/archive/v2_0/v2_0_0_IMPLEMENT.md`.

## Key files
- `app/transcribe.py` — watch loop + per-file transcription.
- `app/formats.py` — output formatters (md / srt / txt / json + result-dict normalization).
- `app/backfill.py` — regenerate `.md`/`.srt` from existing JSON.
- `ui/` — the in-browser version: `index.html` (UI), `engine.js` + `worker.js` (Whisper), `formats.js` (port of `app/formats.py`).
- `Dockerfile` · `docker-compose.yml` (`WHISPER_MODEL` env, model cache volume) · `requirements.txt`.

## Run
`docker compose up -d --build` → drop files in `data/uploads/` → results in `data/transcriptions/`.
Change model: `WHISPER_MODEL` in `docker-compose.yml`. Backfill: `docker compose exec whisper python /app/backfill.py`.

## Guardrails
- `data/` is **gitignored** — private audio/transcripts must never be committed (this is a public repo).
- Startup must never depend on the network or the wall clock (see "Common Pitfalls" in `AUTO_TRANSCRIBE.md`).
- Keep the `.json` output whisper-compatible even if the engine changes.
- `ui/formats.js` and `app/formats.py` must produce the same `.md`, `.srt`, and `.txt`. Change both or neither.
- `ui/` is excluded from the Docker build context (`.dockerignore`).
