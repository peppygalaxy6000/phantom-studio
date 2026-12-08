// Generation providers. The ONE entry point for images, video, voice, music and transcription.
// Interface: docs/ARCHITECTURE.md → "Providers interface".
import fs from "node:fs";
import path from "node:path";
import type { Capability, ID, Provider, ProviderKind } from "@/lib/types";
import { costs, providers } from "../repo";
import { phantomHome } from "../paths";
import { elevenlabs } from "./elevenlabs";
import { fal, falCachedPrice, falFetchPrice, falUsd } from "./fal";
import { google } from "./google";
import { kie, KIE_USD_PER_CREDIT } from "./kie";
import { openai } from "./openai";
import { loadCustom } from "./custom";
import { ProviderError, type Adapter, type Estimate, type GenOpts, type GenRequest, type GenResult, type ModelSpec, type Transcript } from "./types";

export type { GenRequest, GenResult, GenOpts, Estimate, ModelSpec, Transcript } from "./types";
export { ProviderError } from "./types";

const ADAPTERS: Record<Exclude<ProviderKind, "custom">, Adapter> = { kie, fal, google, openai, elevenlabs };

export const KIND_LABEL: Record<ProviderKind, string> = {
  kie: "KIE.ai",
  fal: "fal.ai",
  google: "Google (Gemini API)",
  openai: "OpenAI",
  elevenlabs: "ElevenLabs",
  custom: "Custom",
};

/** Where users get a key, shown next to the key field. */
export const KIND_KEY_URL: Record<ProviderKind, string | null> = {
  kie: "https://kie.ai/api-key",
  fal: "https://fal.ai/dashboard/keys",
  google: "https://aistudio.google.com/apikey",
  openai: "https://platform.openai.com/api-keys",
  elevenlabs: "https://elevenlabs.io/app/settings/api-keys",
  custom: null,
};

/** Capabilities a provider kind covers out of the box (used when a provider is added without a list). */
export function defaultCapabilities(kind: ProviderKind): Capability[] {
  if (kind === "custom") return [];
  return Array.from(new Set(ADAPTERS[kind].models.map((m) => m.capability)));
}

export function modelsFor(kind: ProviderKind): { capability: Capability; model: string; label: string; default?: boolean; audio?: boolean; notes?: string }[] {
  if (kind === "custom") return [];
  return ADAPTERS[kind].models.map(({ capability, model, label, default: d, audio, notes }) => ({ capability, model, label, default: d, audio, notes }));
}

/** First provider (in the order the user added them) whose capabilities include `cap`. */
export function pickProvider(cap: Capability): Provider | null {
  return providers.list().find((p) => p.capabilities.includes(cap)) ?? null;
}

function resolve(req: GenRequest): { provider: Provider; spec: ModelSpec } {
  const provider = req.providerId ? providers.get(req.providerId) : pickProvider(req.capability);
  if (!provider) {
    if (req.providerId) throw new ProviderError("That provider was removed. Pick another one in Settings → Providers.");
    throw new ProviderError(
      `No provider is set up for ${CAP_LABEL[req.capability]}. Add a key in Settings → Providers (KIE.ai covers everything with one key).`,
    );
  }
  if (provider.kind === "custom") {
    return { provider, spec: { capability: req.capability, model: req.model ?? "custom", label: provider.label } };
  }
  const models = ADAPTERS[provider.kind].models.filter((m) => m.capability === req.capability);
  if (!models.length) throw new ProviderError(`${KIND_LABEL[provider.kind]} can't do ${CAP_LABEL[req.capability]} in Phantom Studio. Add another provider for it.`);
  const spec = (req.model && models.find((m) => m.model === req.model)) || models.find((m) => m.default) || models[0];
  // An unknown model id the user/agent typed still goes through (KIE/fal accept any catalogue id).
  if (req.model && spec.model !== req.model) return { provider, spec: { ...spec, model: req.model, label: req.model, price: undefined } };
  return { provider, spec };
}

export const CAP_LABEL: Record<Capability, string> = {
  image: "images",
  image_edit: "image editing with references",
  video_t2v: "text-to-video",
  video_i2v: "image-to-video",
  video_talking: "talking video (native speech)",
  tts: "voiceover",
  music: "music",
  sfx: "sound effects",
};

// ─── learned prices (this install's own receipts) ──────────────────────────────
type Learned = Record<string, { n: number; perSecUsd?: number; perCallUsd?: number; perSecCredits?: number; perCallCredits?: number }>;
const learnedFile = () => path.join(phantomHome(), "cache", "pricing-learned.json");
function readLearned(): Learned {
  try {
    return JSON.parse(fs.readFileSync(learnedFile(), "utf8"));
  } catch {
    return {};
  }
}
function learn(key: string, req: GenRequest, usd: number | null, credits: number | null) {
  if (usd == null && credits == null) return;
  const all = readLearned();
  const cur = all[key] ?? { n: 0 };
  const avg = (old: number | undefined, v: number) => (old == null ? v : (old * cur.n + v) / (cur.n + 1));
  const secs = req.capability.startsWith("video") || req.capability === "music" ? req.durationSec : undefined;
  if (secs) {
    if (usd != null) cur.perSecUsd = avg(cur.perSecUsd, usd / secs);
    if (credits != null) cur.perSecCredits = avg(cur.perSecCredits, credits / secs);
  } else {
    if (usd != null) cur.perCallUsd = avg(cur.perCallUsd, usd / Math.max(1, req.n ?? 1));
    if (credits != null) cur.perCallCredits = avg(cur.perCallCredits, credits / Math.max(1, req.n ?? 1));
  }
  cur.n += 1;
  all[key] = cur;
  fs.mkdirSync(path.dirname(learnedFile()), { recursive: true });
  fs.writeFileSync(learnedFile(), JSON.stringify(all, null, 2));
}
const learnKey = (kind: ProviderKind, model: string, req: GenRequest) => `${kind}:${model}:${req.resolution ?? ""}`;

// ─── estimate ─────────────────────────────────────────────────────────────────
/**
 * Price for one request, without calling anything. Order: this install's receipts → published/observed price →
 * fal's live price (cached; warm it with estimateAsync) → null. Never guessed.
 */
export function estimate(req: GenRequest): Estimate {
  let provider: Provider, spec: ModelSpec;
  try {
    ({ provider, spec } = resolve(req));
  } catch {
    return { providerId: null, model: req.model ?? "", usd: null, credits: null, basis: null };
  }
  const base = { providerId: provider.id, model: spec.model };
  const qty = Math.max(1, req.n ?? 1);
  const secs = req.durationSec ?? (req.capability.startsWith("video") ? spec.durations?.max && Math.min(8, spec.durations.max) : undefined);

  const l = readLearned()[learnKey(provider.kind, spec.model, req)];
  if (l) {
    const perSec = req.capability.startsWith("video") || req.capability === "music";
    const usd = perSec ? (l.perSecUsd != null && secs ? l.perSecUsd * secs : null) : l.perCallUsd != null ? l.perCallUsd * qty : null;
    const credits = perSec ? (l.perSecCredits != null && secs ? l.perSecCredits * secs : null) : l.perCallCredits != null ? l.perCallCredits * qty : null;
    if (usd != null || credits != null) return { ...base, usd: usd == null ? null : +usd.toFixed(4), credits: credits == null ? null : +credits.toFixed(2), basis: "learned" };
  }
  const p = spec.price;
  if (p) {
    const mult = p.unit === "second" ? secs ?? null : p.unit === "1k_chars" ? (req.text ?? req.prompt).length / 1000 : qty;
    if (mult != null) {
      const credits = p.credits != null ? +(p.credits * mult).toFixed(2) : null;
      const usd = p.usd != null ? +(p.usd * mult).toFixed(4) : credits != null && provider.kind === "kie" ? +(credits * KIE_USD_PER_CREDIT).toFixed(4) : null;
      return { ...base, usd, credits, basis: p.basis };
    }
  }
  if (provider.kind === "fal") {
    const usd = falUsd(falCachedPrice(spec.model), { ...req, durationSec: secs ?? undefined });
    if (usd != null) return { ...base, usd, credits: null, basis: "live" };
  }
  return { ...base, usd: null, credits: null, basis: null };
}

/** Same as estimate(), but fetches fal's live price first if needed. */
export async function estimateAsync(req: GenRequest): Promise<Estimate> {
  const e = estimate(req);
  if (e.usd == null && e.providerId) {
    const p = providers.get(e.providerId);
    const key = p && providers.secret(p.id);
    if (p?.kind === "fal" && key) {
      await falFetchPrice(e.model, key);
      return estimate(req);
    }
  }
  return e;
}

// ─── generate ─────────────────────────────────────────────────────────────────
export async function generate(req: GenRequest, opts: GenOpts): Promise<GenResult> {
  const { provider, spec } = resolve(req);
  const apiKey = providers.secret(provider.id);
  if (!apiKey) throw new ProviderError("This provider has no API key saved.");
  const log = opts.log ?? (() => {});
  fs.mkdirSync(opts.outDir, { recursive: true });
  if (req.images) for (const f of req.images) if (!/^https?:/.test(f) && !fs.existsSync(f)) throw new ProviderError(`Reference file not found: ${f}`);

  let files: string[];
  let usd: number | null = null;
  let credits: number | null = null;
  if (provider.kind === "custom") {
    const mod = await loadCustom(provider.id);
    const r = await mod.generate(req, { apiKey, baseUrl: provider.baseUrl, outDir: opts.outDir, log, signal: opts.signal, model: req.model });
    files = r.files ?? [];
    usd = r.usd ?? null;
    credits = r.credits ?? null;
  } else {
    const r = await ADAPTERS[provider.kind].run({ req, model: spec, apiKey, baseUrl: provider.baseUrl, outDir: opts.outDir, log, signal: opts.signal });
    ({ files, usd, credits } = r);
  }
  if (!files.length) throw new ProviderError(`${provider.label}: nothing was generated`);

  // Price unknown from the provider? Use the documented/learned estimate so spend is still tracked.
  if (usd == null && credits == null) {
    const e = estimate({ ...req, providerId: provider.id, model: spec.model });
    if (e.basis === "docs" || e.basis === "live") usd = e.usd;
  } else {
    learn(learnKey(provider.kind, spec.model, req), req, usd, credits);
  }

  if (opts.ctx && (opts.ctx.brandId || opts.ctx.videoId)) {
    costs.add({
      brandId: opts.ctx.brandId ?? null,
      videoId: opts.ctx.videoId ?? null,
      providerId: provider.id,
      model: spec.model,
      what: opts.ctx.what ?? CAP_LABEL[req.capability],
      usd,
      credits,
    });
  }
  log(`Saved ${files.length} file(s)${usd != null ? ` · $${usd.toFixed(3)}` : ""}${credits != null ? ` · ${credits} credits` : ""}`);
  return { files, providerId: provider.id, model: spec.model, usd, credits };
}

// ─── test / transcribe ────────────────────────────────────────────────────────
export async function testProvider(providerId: ID): Promise<{ ok: boolean; message: string }> {
  const p = providers.get(providerId);
  if (!p) return { ok: false, message: "Provider not found." };
  const key = providers.secret(providerId);
  if (!key) return { ok: false, message: "No API key saved." };
  if (p.kind === "custom") {
    try {
      const mod = await loadCustom(providerId);
      return mod.test ? await mod.test({ apiKey: key, baseUrl: p.baseUrl }) : { ok: true, message: "Adapter loaded. It has no test() so the key itself wasn't checked." };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }
  return ADAPTERS[p.kind].test(key, p.baseUrl);
}

/** Test a key before it's saved (setup wizard). */
export async function testKey(kind: ProviderKind, apiKey: string, baseUrl: string | null = null) {
  if (kind === "custom") return { ok: true, message: "Custom keys are checked once the adapter exists." };
  return ADAPTERS[kind].test(apiKey, baseUrl);
}

/** Word-level transcript from the first connected provider that can transcribe (OpenAI → ElevenLabs → fal). null if none. */
export async function transcribe(file: string, signal?: AbortSignal): Promise<Transcript | null> {
  const order: ProviderKind[] = ["openai", "elevenlabs", "fal"];
  const list = providers.list();
  for (const kind of order) {
    const p = list.find((x) => x.kind === kind);
    const key = p && providers.secret(p.id);
    const a = ADAPTERS[kind as Exclude<ProviderKind, "custom">];
    if (p && key && a.transcribe) {
      try {
        return await a.transcribe(file, key, p.baseUrl, signal);
      } catch (e) {
        if (signal?.aborted) throw e;
        // try the next provider
      }
    }
  }
  return null;
}

/** Which providers can transcribe right now (for UI hints). */
export function canTranscribe(): boolean {
  return providers.list().some((p) => p.kind === "openai" || p.kind === "elevenlabs" || p.kind === "fal");
}
