// ElevenLabs — voices, music, sound effects, transcription.
// Docs (fetched 2026-12-07), https://elevenlabs.io/docs/api-reference/…
//   text-to-speech/convert          POST /v1/text-to-speech/{voice_id}?output_format=…  {text, model_id}  → audio bytes
//   music/compose                   POST /v1/music {prompt, music_length_ms (3000–600000), model_id: music_v1|music_v2|music_v2_5, force_instrumental}
//   text-to-sound-effects/convert   POST /v1/sound-generation {text, duration_seconds (0.5–30), model_id: eleven_text_to_sound_v2|v3}
//   speech-to-text/convert          POST /v1/speech-to-text (multipart: model_id scribe_v2, file, timestamps_granularity=word) → words[{text,type,start,end}]
//   user/subscription/get           GET  /v1/user/subscription → character_count, character_limit
//   overview/models                 eleven_v4, eleven_v4_turbo, eleven_multilingual_v2, eleven_flash_v2_5 …
// Pricing is plan-based (characters / credits), so USD is not computed.
import fs from "node:fs";
import path from "node:path";
import { mimeFor, outBase, request, writeBytes } from "./http";
import type { Adapter, AdapterCall, AdapterResult, ModelSpec, Transcript } from "./types";

const API = "https://api.elevenlabs.io";
const WHO = "ElevenLabs";
/** "Alice" — a default ElevenLabs voice (also listed as a KIE built-in voice). Users pick their own in Settings. */
export const DEFAULT_VOICE = "Xb7hH8MSUJpSbSDYk0k2";

export const ELEVEN_MODELS: ModelSpec[] = [
  { capability: "tts", model: "eleven_v4", label: "Eleven v4", default: true },
  { capability: "tts", model: "eleven_v4_turbo", label: "Eleven v4 Turbo" },
  { capability: "tts", model: "eleven_multilingual_v2", label: "Eleven Multilingual v2" },
  { capability: "music", model: "music_v2_5", label: "Eleven Music v2.5", default: true },
  { capability: "sfx", model: "eleven_text_to_sound_v3", label: "Sound Effects v3", default: true },
];

const hdr = (key: string) => ({ "xi-api-key": key });

async function binary(url: string, key: string, json: unknown, signal?: AbortSignal) {
  const res = await request<Response>(url, { who: WHO, headers: hdr(key), json, signal, raw: true, timeoutMs: 600_000 });
  return Buffer.from(await res.arrayBuffer());
}

async function run(call: AdapterCall): Promise<AdapterResult> {
  const { req, apiKey, signal, log } = call;
  const base = (call.baseUrl ?? API).replace(/\/$/, "");
  let buf: Buffer;
  if (req.capability === "tts") {
    log(`ElevenLabs: voice ${req.voiceId ?? "default"}…`);
    buf = await binary(`${base}/v1/text-to-speech/${encodeURIComponent(req.voiceId ?? DEFAULT_VOICE)}?output_format=mp3_44100_128`, apiKey, { text: req.text ?? req.prompt, model_id: call.model.model }, signal);
  } else if (req.capability === "music") {
    const prompt = [req.style ?? req.prompt, req.lyrics ? `Lyrics:\n${req.lyrics}` : ""].filter(Boolean).join("\n\n");
    buf = await binary(
      `${base}/v1/music`,
      apiKey,
      {
        prompt,
        model_id: call.model.model,
        force_instrumental: req.instrumental ?? !req.lyrics,
        ...(req.durationSec ? { music_length_ms: Math.max(3000, Math.min(600_000, Math.round(req.durationSec * 1000))) } : {}),
      },
      signal,
    );
  } else {
    buf = await binary(
      `${base}/v1/sound-generation`,
      apiKey,
      { text: req.prompt, model_id: call.model.model, ...(req.durationSec ? { duration_seconds: Math.max(0.5, Math.min(30, req.durationSec)) } : {}) },
      signal,
    );
  }
  return { files: [writeBytes(buf, call.outDir, outBase(req.capability), ".mp3")], usd: null, credits: null };
}

export const elevenlabs: Adapter = {
  kind: "elevenlabs",
  models: ELEVEN_MODELS,
  run,
  async test(apiKey, baseUrl) {
    try {
      const r = await request<{ character_count?: number; character_limit?: number }>(`${(baseUrl ?? API).replace(/\/$/, "")}/v1/user/subscription`, {
        who: WHO,
        headers: hdr(apiKey),
        retries: 1,
      });
      const left = r?.character_limit != null && r?.character_count != null ? ` ${r.character_limit - r.character_count} characters left this period.` : "";
      return { ok: true, message: `Key works.${left}` };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  },
  async transcribe(file, apiKey, baseUrl, signal): Promise<Transcript | null> {
    const fd = new FormData();
    fd.append("model_id", "scribe_v2");
    fd.append("timestamps_granularity", "word");
    fd.append("file", await fs.openAsBlob(file, { type: mimeFor(file) }), path.basename(file));
    const r = await request<{ text?: string; words?: { text: string; type: string; start?: number; end?: number }[] }>(`${(baseUrl ?? API).replace(/\/$/, "")}/v1/speech-to-text`, {
      who: WHO,
      headers: hdr(apiKey),
      body: fd,
      method: "POST",
      signal,
      timeoutMs: 600_000,
    });
    return {
      text: r?.text ?? "",
      words: (r?.words ?? []).filter((w) => w.type === "word" && w.start != null).map((w) => ({ w: w.text, start: w.start!, end: w.end ?? w.start! })),
    };
  },
};
