import type { Capability, ID, ProviderKind } from "@/lib/types";

export interface GenRequest {
  capability: Capability;
  prompt: string;
  /** Force a provider; else pickProvider(capability). */
  providerId?: ID;
  /** Provider model id; else the provider's default for the capability. */
  model?: string;
  /** Absolute paths: references / start frame (image_edit, video_i2v, video_talking). */
  images?: string[];
  /** Absolute path (video_i2v). */
  endImage?: string;
  durationSec?: number;
  /** "9:16" | "16:9" | "1:1" | "4:5" | "3:4" … */
  aspect?: string;
  /** Video models with native audio (default true for video_talking). */
  withAudio?: boolean;
  /** "480p" | "720p" | "1080p" for video; "1K" | "2K" | "4K" for images. Provider default if omitted. */
  resolution?: string;
  voiceId?: string; // tts
  text?: string; // tts / talking line
  lyrics?: string;
  style?: string;
  instrumental?: boolean; // music
  title?: string; // music
  n?: number;
}

export interface GenResult {
  files: string[];
  providerId: ID;
  model: string;
  usd: number | null;
  credits: number | null;
}

export interface GenContext {
  brandId?: ID | null;
  videoId?: ID | null;
  /** What this generation is for, e.g. "Scene 3 clip". Shown in the cost log. */
  what?: string;
}

export interface GenOpts {
  outDir: string;
  log?: (s: string) => void;
  signal?: AbortSignal;
  /** When set, generate() records the spend with costs.add(). */
  ctx?: GenContext;
}

export interface Estimate {
  providerId: ID | null;
  model: string;
  usd: number | null;
  credits: number | null;
  /** Where the number comes from: "docs" | "observed" | "learned" | "live" | null. */
  basis?: string | null;
}

export interface ModelSpec {
  capability: Capability;
  model: string;
  label: string;
  default?: boolean;
  /** Native audio for video models. */
  audio?: boolean;
  maxImages?: number;
  durations?: { min: number; max: number };
  /** Price hint: per call or per second of output. */
  price?: { unit: "call" | "second" | "1k_chars"; usd?: number; credits?: number; basis: "docs" | "observed" };
  notes?: string;
}

/** Everything an adapter needs to run one request. */
export interface AdapterCall {
  req: GenRequest;
  model: ModelSpec;
  apiKey: string;
  baseUrl: string | null;
  outDir: string;
  log: (s: string) => void;
  signal?: AbortSignal;
}

export interface AdapterResult {
  files: string[];
  usd: number | null;
  credits: number | null;
}

export interface Adapter {
  kind: ProviderKind;
  models: ModelSpec[];
  run(call: AdapterCall): Promise<AdapterResult>;
  /** Cheapest real call proving the key works. Never a paid generation. */
  test(apiKey: string, baseUrl: string | null): Promise<{ ok: boolean; message: string }>;
  transcribe?(file: string, apiKey: string, baseUrl: string | null, signal?: AbortSignal): Promise<Transcript | null>;
}

export interface Transcript {
  text: string;
  words?: { w: string; start: number; end: number }[];
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public status?: number,
    public retryable = false,
  ) {
    super(message);
  }
}
