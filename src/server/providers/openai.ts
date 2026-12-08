// OpenAI — GPT Image (Images API) + whisper-1 word timestamps for captions.
// Docs (fetched 2026-12-07):
//   https://developers.openai.com/api/docs/guides/image-generation.md
//     POST /v1/images/generations {model, prompt, size, quality, n}  → data[].b64_json, usage
//     POST /v1/images/edits (multipart: model, prompt, image[] …)   → same
//     Models: gpt-image-2.6-flare (fast everyday), gpt-image-2.6-sunburst (editing precision).
//     Custom sizes "WxH": multiples of 16, ratio 1:3..3:1, ≤3840 px per edge, 655,360–8,294,400 px total.
//     Cost: image output $30 per 1M tokens (2.6); GPT-Image-2.5 input $8/M image, $5/M text.
//   https://developers.openai.com/api/docs/guides/speech-to-text.md
//     whisper-1 + response_format=verbose_json + timestamp_granularities[]=word (supported until 2027-02-26)
import fs from "node:fs";
import path from "node:path";
import { mimeFor, outBase, request, writeBytes } from "./http";
import { ProviderError, type Adapter, type AdapterCall, type AdapterResult, type ModelSpec, type Transcript } from "./types";

const API = "https://api.openai.com/v1";
const WHO = "OpenAI";
const FLARE = "gpt-image-2.6-flare";
const SUNBURST = "gpt-image-2.6-sunburst";

export const OPENAI_MODELS: ModelSpec[] = [
  { capability: "image", model: FLARE, label: "GPT Image 2.6 Flare", default: true },
  { capability: "image", model: SUNBURST, label: "GPT Image 2.6 Sunburst" },
  { capability: "image_edit", model: SUNBURST, label: "GPT Image 2.6 Sunburst (edit with references)", default: true, maxImages: 16 },
  { capability: "image_edit", model: FLARE, label: "GPT Image 2.6 Flare (edit)", maxImages: 16 },
];

/** Aspect → a size the 2.6 models accept (multiples of 16, within the pixel limits). */
export function openaiSize(aspect?: string, resolution?: string): string {
  const big = resolution === "4K" || resolution === "2K";
  const table: Record<string, [string, string]> = {
    "9:16": ["864x1536", "1152x2048"],
    "16:9": ["1536x864", "2048x1152"],
    "1:1": ["1024x1024", "2048x2048"],
    "4:5": ["1024x1280", "1536x1920"],
    "5:4": ["1280x1024", "1920x1536"],
    "3:4": ["1152x1536", "1536x2048"],
    "4:3": ["1536x1152", "2048x1536"],
    "2:3": ["1024x1536", "1360x2048"],
    "3:2": ["1536x1024", "2048x1360"],
  };
  const t = table[aspect ?? "1:1"] ?? table["1:1"];
  return big ? t[1] : t[0];
}

interface ImgResp {
  data?: { b64_json?: string; url?: string }[];
  usage?: { input_tokens?: number; output_tokens?: number; input_tokens_details?: { image_tokens?: number; text_tokens?: number } };
}

/** Docs publish $30/M image output tokens for 2.6 (input rates for 2.6 aren't listed, so they aren't counted). */
export function openaiUsd(u: ImgResp["usage"]): number | null {
  if (!u?.output_tokens) return null;
  return +((u.output_tokens * 30) / 1_000_000).toFixed(4);
}

async function run(call: AdapterCall): Promise<AdapterResult> {
  const { req, apiKey, signal, log } = call;
  const base = (call.baseUrl ?? API).replace(/\/$/, "");
  const size = openaiSize(req.aspect, req.resolution);
  const imgs = req.images ?? [];
  let r: ImgResp;
  if (imgs.length) {
    const fd = new FormData();
    fd.append("model", call.model.model);
    fd.append("prompt", req.prompt);
    fd.append("size", size);
    fd.append("n", String(req.n ?? 1));
    for (const f of imgs.slice(0, 16)) fd.append("image[]", await fs.openAsBlob(f, { type: mimeFor(f) }), path.basename(f));
    log(`OpenAI: editing with ${imgs.length} reference(s)…`);
    r = await request<ImgResp>(`${base}/images/edits`, { who: WHO, headers: { authorization: `Bearer ${apiKey}` }, body: fd, method: "POST", signal, timeoutMs: 600_000, retries: 2 });
  } else {
    log(`OpenAI: generating ${size}…`);
    r = await request<ImgResp>(`${base}/images/generations`, {
      who: WHO,
      headers: { authorization: `Bearer ${apiKey}` },
      json: { model: call.model.model, prompt: req.prompt, size, n: req.n ?? 1 },
      signal,
      timeoutMs: 600_000,
      retries: 2,
    });
  }
  const files = (r?.data ?? []).filter((d) => d.b64_json).map((d) => writeBytes(d.b64_json!, call.outDir, outBase("image"), ".png"));
  if (!files.length) throw new ProviderError(`${WHO}: no image returned`);
  return { files, usd: openaiUsd(r.usage), credits: null };
}

export const openai: Adapter = {
  kind: "openai",
  models: OPENAI_MODELS,
  run,
  async test(apiKey, baseUrl) {
    try {
      await request(`${(baseUrl ?? API).replace(/\/$/, "")}/models`, { who: WHO, headers: { authorization: `Bearer ${apiKey}` }, retries: 1 });
      return { ok: true, message: "Key works." };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  },
  async transcribe(file, apiKey, baseUrl, signal): Promise<Transcript | null> {
    const fd = new FormData();
    fd.append("file", await fs.openAsBlob(file, { type: mimeFor(file) }), path.basename(file));
    fd.append("model", "whisper-1");
    fd.append("response_format", "verbose_json");
    fd.append("timestamp_granularities[]", "word");
    const r = await request<{ text?: string; words?: { word: string; start: number; end: number }[] }>(`${(baseUrl ?? API).replace(/\/$/, "")}/audio/transcriptions`, {
      who: WHO,
      headers: { authorization: `Bearer ${apiKey}` },
      body: fd,
      method: "POST",
      signal,
      timeoutMs: 600_000,
    });
    return { text: r?.text ?? "", words: (r?.words ?? []).map((w) => ({ w: w.word, start: w.start, end: w.end })) };
  },
};
