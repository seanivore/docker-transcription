# Auto-Transcribe

Private speech-to-text in two forms: a Docker folder-watcher and an in-browser version. Files never leave your machine.

![The in-browser version](ui/og.png)

## Two Versions

  + **Docker tool** (`app/`)
    - Drop an audio or video file in `data/uploads/`; transcripts appear in `data/transcriptions/`, and the source moves to `data/uploads/processed/`.
    - The container polls every 10 seconds (`app/transcribe.py` `POLL_SECONDS`).
    - Whisper runs through faster-whisper (CTranslate2, CPU, int8), with ffmpeg for decoding.
  + **Browser version** (`ui/`)
    - Try it at `https://product.august.style/private-transcription/prototype`.
    - Whisper runs in the visitor's browser; nothing is uploaded. Details are in [`ui/README.md`](ui/README.md).

## Run the Docker Tool

```bash
# Clone
git clone https://github.com/seanivore/docker-transcription.git
cd docker-transcription

# Build and run (the first launch downloads the model into a cache volume)
docker compose up -d --build

# Watch it work
docker compose logs -f whisper
```

Then drop a file into `data/uploads/`.

## Outputs

Each file produces four outputs in `data/transcriptions/`:

  - `{name}.md`: human-readable and timestamped, with a clean, stable name.
  - `{name}_{timestamp}.srt`: subtitles.
  - `{name}_{timestamp}.txt`: plain text.
  - `{name}_{timestamp}.json`: the full result, in the openai-whisper schema.

The timestamped Markdown looks like this:

```
# my-voice-note

[00:00:00 – 00:00:25] The types of science findings that come out that end up contradicting everything…

[00:01:52 – 00:01:59] It might even be statistically significant depending on how many people you have at work. You should do it. I love science.
```

## Formats

28 extensions: mp3, wav, m4a, m4b, mp4, m4v, mov, mkv, avi, wmv, mpeg, mpga, mp2, webm, ogg, oga, opus, spx, flac, aac, caf, aiff, aif, amr, wma, 3gp, ts, flv (`app/transcribe.py` `AUDIO_EXTS`). The browser version accepts the same list.

## Models

  - The Docker tool defaults to `large-v3` (`docker-compose.yml`). Turnaround scales with audio length and model size.
  - The browser version runs Base on a computer and Tiny on a phone, transcribing, with the language detected (`ui/index.html`); since v0.2 it has no Settings block. On a phone it runs on the CPU, and turns away a video over 300 MB with a word: a 3 min 13 s HD (1080p) iPhone recording, 376 MB, finished in one iOS browser and ran out of memory halfway in Safari (2026-12-15).

## Usage Notes

  - **Change the model**: edit `WHISPER_MODEL` in `docker-compose.yml` (`large-v3`, `medium`, `small`, `base`, `tiny`), then run `docker compose up -d`.
  - **Backfill old transcripts** with the current formats: `docker compose exec whisper python /app/backfill.py`.
  - **Update dependencies**: `docker compose build --pull`, or let Dependabot open weekly PRs.

## Project Structure

```text
docker-transcription/
├── Dockerfile              # python:3.10-slim + ffmpeg + faster-whisper
├── docker-compose.yml      # service, WHISPER_MODEL env, model cache volume
├── requirements.txt        # pinned dependencies
├── app/
│   ├── transcribe.py       # watch loop + transcription
│   ├── formats.py          # output formatters (md / srt / txt / json)
│   └── backfill.py         # regenerate md/srt from existing transcripts
├── data/                   # your files (gitignored)
│   ├── uploads/            #   drop files here → processed/ when done
│   └── transcriptions/     #   results appear here
├── ui/                     # the in-browser version (static, see ui/README.md)
└── assets/docs/            # architecture + roadmap docs
```

## Documentation

| Document                                                     | Description                                      |
| ------------------------------------------------------------ | ------------------------------------------------ |
| [Architecture](assets/docs/AUTO_TRANSCRIBE.md)               | Complete technical reference, run/test, pitfalls |
| [v2.0 plan](assets/docs/archive/v2_0/v2_0_0_IMPLEMENT.md)    | Original plan for the browser version (archived) |

## Status

The Docker tool is v1.1 (`assets/docs/AUTO_TRANSCRIBE.md`). The browser version is v0.1.0 (`ui/index.html`).

## License

MIT. See [LICENSE](LICENSE).

## About

**Auto-Transcribe** was built by **Sean August Horvath** to turn spoken thought — voice notes, videos — into clean, agent-ready text without ads, signups, or sending private audio to anyone.

  - Contact: sean@august.style
  - Web: [august.style](https://august.style)
