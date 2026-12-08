// Shared helpers for agent CLI detection and provider kinds (setup wizard + settings).
import type { AgentCli, Capability, Format, ProviderKind } from "@/lib/types";

export interface CliInfo {
  id: AgentCli;
  installed: boolean;
  version: string | null;
  loggedIn: boolean | null;
  path: string | null;
  /** Install / sign-in instructions from the engine, when it provides them. */
  install: string | null;
  login: string | null;
}
export interface DetectResult {
  clis: CliInfo[];
  ffmpeg: { installed: boolean; version: string | null };
}

export const CLI_META: Record<AgentCli, { name: string; by: string; install: string[]; login: string }> = {
  claude: {
    name: "Claude Code",
    by: "Anthropic",
    install: ["npm install -g @anthropic-ai/claude-code"],
    login: "Run `claude` once in a terminal and sign in.",
  },
  codex: {
    name: "Codex CLI",
    by: "OpenAI",
    install: ["npm install -g @openai/codex"],
    login: "Run `codex login` once in a terminal.",
  },
  grok: {
    name: "Grok CLI",
    by: "xAI",
    install: [],
    login: "Install xAI's Grok CLI from its official docs, sign in once in a terminal, then click Re-check.",
  },
};

/** Accepts the engine's detect payload in a few reasonable shapes. */
export function normalizeDetect(raw: unknown): DetectResult {
  const r = (raw ?? {}) as Record<string, unknown>;
  const ids: AgentCli[] = ["claude", "codex", "grok"];
  let list: Record<string, unknown>[] = [];
  if (Array.isArray(r.clis)) list = r.clis as Record<string, unknown>[];
  else if (Array.isArray(r.agents)) list = r.agents as Record<string, unknown>[];
  else
    list = ids
      .map((id) => {
        const v = (r.clis as Record<string, unknown>)?.[id] ?? r[id];
        return v && typeof v === "object" ? { id, ...(v as object) } : null;
      })
      .filter(Boolean) as Record<string, unknown>[];
  const clis = ids.map((id) => {
    const x = list.find((c) => (c.id ?? c.cli ?? c.name) === id) ?? {};
    return {
      id,
      installed: !!x.installed,
      version: typeof x.version === "string" ? x.version.replace(/\s*\(.*\)\s*$/, "").trim() || null : null,
      loggedIn: x.loggedIn === undefined ? null : (x.loggedIn as boolean | null),
      path: (x.path as string) ?? null,
      install: (x.install as string) ?? null,
      login: (x.login as string) ?? null,
    };
  });
  const f = r.ffmpeg as Record<string, unknown> | boolean | undefined;
  const ffmpeg = typeof f === "boolean" ? { installed: f, version: null } : { installed: !!f?.installed, version: (f?.version as string) ?? null };
  return { clis, ffmpeg };
}

export const FFMPEG_INSTALL: { os: string; cmd: string }[] = [
  { os: "macOS", cmd: "brew install ffmpeg" },
  { os: "Windows", cmd: "winget install Gyan.FFmpeg" },
  { os: "Linux", cmd: "sudo apt install ffmpeg" },
];

export const PROVIDER_KINDS: { kind: ProviderKind; name: string; blurb: string; caps: Capability[]; keyUrl?: string }[] = [
  {
    kind: "kie",
    name: "KIE.ai",
    blurb: "One key for Seedance, Kling, Veo, Nano Banana, GPT Image, Suno and voices. Covers every built-in format.",
    caps: ["image", "image_edit", "video_t2v", "video_i2v", "video_talking", "tts", "music"],
    keyUrl: "https://kie.ai/api-key",
  },
  {
    kind: "fal",
    name: "fal.ai",
    blurb: "Large catalogue of image, video and audio models.",
    caps: ["image", "image_edit", "video_t2v", "video_i2v", "video_talking", "tts", "music", "sfx"],
    keyUrl: "https://fal.ai/dashboard/keys",
  },
  {
    kind: "google",
    name: "Google (Gemini)",
    blurb: "Veo video and Nano Banana images with a Gemini API key.",
    caps: ["image", "image_edit", "video_t2v", "video_i2v", "video_talking"],
    keyUrl: "https://aistudio.google.com/apikey",
  },
  {
    kind: "openai",
    name: "OpenAI",
    blurb: "GPT Image for stills and product shots, plus text-to-speech.",
    caps: ["image", "image_edit", "tts"],
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    kind: "elevenlabs",
    name: "ElevenLabs",
    blurb: "Voices, voiceovers, music and sound effects.",
    caps: ["tts", "music", "sfx"],
    keyUrl: "https://elevenlabs.io/app/settings/api-keys",
  },
  {
    kind: "custom",
    name: "Other",
    blurb: "Any other API. Say what it's for and the agent writes an adapter from its docs.",
    caps: [],
  },
];

export const CAP_LABEL: Record<Capability, string> = {
  image: "Images",
  image_edit: "Image edits / refs",
  video_t2v: "Text → video",
  video_i2v: "Image → video",
  video_talking: "Talking video",
  tts: "Voiceover",
  music: "Music",
  sfx: "Sound effects",
};

export function normalizeFormats(raw: unknown): Format[] {
  if (Array.isArray(raw)) return raw as Format[];
  const r = raw as { formats?: Format[] } | undefined;
  return r?.formats ?? [];
}
