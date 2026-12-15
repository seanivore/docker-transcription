// worker.js — real in-browser Whisper transcription (transformers.js v3).
// ---------------------------------------------------------------------------
// Runs off the main thread so the cube animation never stutters. The main
// thread (engine.js) decodes the audio to 16 kHz mono PCM and hands it here;
// this worker loads the ONNX Whisper model and returns whisper-shaped output.
//
// Code-owned. The Claude Design repackage loop is retired (2026-11-25); edit this file in place.
// ---------------------------------------------------------------------------
// jsdelivr's /+esm endpoint flattens the dependency graph (resolves the bare
// onnxruntime-common/onnxruntime-web specifiers) so this loads buildless — no
// bundler required. The pre-bundled dist/*.web.js files do NOT (they externalize
// ort for a bundler), so don't "simplify" this back to a dist path.
import { pipeline, WhisperTextStreamer, Tensor } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1/+esm";

// Per-device quantization. Every model in engine.js's ladder has been verified
// to ship these exact ONNX files (encoder_model_q4 + decoder_model_merged_q4,
// and the *_quantized fallbacks), so neither config 404s at runtime.
const CFG = {
  webgpu: { device: "webgpu", dtype: { encoder_model: "q4", decoder_model_merged: "q4" } },
  wasm:   { device: "wasm",   dtype: "q8" }
};

let pipe = null;

async function build(model_id, device) {
  pipe = await pipeline("automatic-speech-recognition", model_id, {
    ...CFG[device],
    progress_callback: (x) => self.postMessage({ type: "progress", data: x })
  });
}

async function load({ model_id, cpu }) {
  // WebGPU when the browser has it (fast, needs no COOP/COEP headers), else
  // CPU/WASM single-threaded. If WebGPU init throws, fall back to WASM.
  let device = (!cpu && typeof navigator !== "undefined" && navigator.gpu) ? "webgpu" : "wasm";
  try {
    await build(model_id, device);
  } catch (err) {
    if (device === "webgpu") {
      self.postMessage({ type: "status", data: "WebGPU unavailable — using CPU (slower)" });
      device = "wasm";
      try {
        await build(model_id, device);
      } catch (e2) {
        self.postMessage({ type: "error", data: String((e2 && e2.message) || e2) });
        return;
      }
    } else {
      self.postMessage({ type: "error", data: String((err && err.message) || err) });
      return;
    }
  }

  if (device === "webgpu") {
    // Compile shaders / warm the graph on silence so the first real run is snappy.
    self.postMessage({ type: "status", data: "warming up the model" });
    try { await pipe(new Float32Array(16000), { language: "en" }); } catch (e) { /* non-fatal */ }
  }

  self.postMessage({ type: "ready", device });
}

const SR = 16000, WIN_S = 30, STRIDE_S = 5, JUMP_S = WIN_S - 2 * STRIDE_S;

// Mirrors the window loop in transformers.js 3.7.1 _call_whisper.
function windowCount(n) {
  const win = SR * WIN_S, jump = SR * JUMP_S;
  let count = 0, off = 0;
  while (true) { count++; if (off + win >= n) break; off += jump; }
  return count;
}

// One decoder step on the first 30 s: the most likely language token wins.
async function detectLanguage(audio) {
  const { input_features } = await pipe.processor(audio.subarray(0, SR * WIN_S));
  const gc = pipe.model.generation_config;
  const ids = new Tensor("int64", BigInt64Array.from([BigInt(gc.decoder_start_token_id)]), [1, 1]);
  const out = await pipe.model({ input_features, decoder_input_ids: ids });
  const logits = out.logits.data;
  let best = "en", bestV = -Infinity;
  for (const [tok, id] of Object.entries(gc.lang_to_id)) {
    if (logits[id] > bestV) { bestV = logits[id]; best = tok.slice(2, -2); }
  }
  return best;
}

async function run({ audio, language, task }) {
  try {
    let lang = (language && language !== "auto") ? language : null;
    if (!lang) {
      self.postMessage({ type: "status", data: "detecting language" });
      try { lang = await detectLanguage(audio); }
      catch (e) { lang = "en"; self.postMessage({ type: "status", data: "language detection failed, using English" }); }
    }
    self.postMessage({ type: "status", data: "listening" });
    const total = windowCount(audio.length);
    const seconds = Math.max(1, audio.length / SR);
    let k = 0, buf = "", best = 0;
    const report = (p) => { best = Math.max(best, Math.min(0.99, p)); self.postMessage({ type: "chunk", data: best }); };
    const flush = () => { if (buf.trim()) self.postMessage({ type: "partial", data: buf.trim() }); buf = ""; };
    const streamer = new WhisperTextStreamer(pipe.tokenizer, {
      skip_prompt: true,
      callback_function: (t) => { buf += t; },
      on_chunk_end: (time) => { flush(); report((k * JUMP_S + time) / seconds); },
      on_finalize: () => { flush(); k++; report(k / total); }
    });
    const opts = {
      return_timestamps: true, chunk_length_s: WIN_S, stride_length_s: STRIDE_S,
      task: task || "transcribe", language: lang, streamer,
      // The small models can loop on a long clip, writing one phrase over and over ("I'm going to be like," for a
      // whole window). A light repetition penalty and no repeated four-token run keep them moving.
      repetition_penalty: 1.15, no_repeat_ngram_size: 4
    };
    const result = await pipe(audio, opts);
    result.language = lang;
    self.postMessage({ type: "complete", data: result });
  } catch (err) {
    self.postMessage({ type: "error", data: String((err && err.message) || err) });
  }
}

self.addEventListener("message", (e) => {
  const m = e.data || {};
  if (m.type === "load") load(m);
  else if (m.type === "run") run(m);
});
