// Shared domain types. Client and server both import this file; keep it free of Node imports.

export type ID = string;

// ─── Agent CLIs ─────────────────────────────────────────────────────────────
export type AgentCli = "claude" | "codex" | "grok";

// ─── Generation providers ───────────────────────────────────────────────────
export type ProviderKind = "kie" | "fal" | "google" | "openai" | "elevenlabs" | "custom";

/** What a provider (or a format) can do / needs. */
export type Capability =
  | "image" // text → image
  | "image_edit" // image(s) + text → image (references, product consistency)
  | "video_t2v" // text → video
  | "video_i2v" // start frame (+ end frame) → video
  | "video_talking" // video with native speech / lip sync
  | "tts"
  | "music"
  | "sfx";

export const CAPABILITIES: Capability[] = [
  "image",
  "image_edit",
  "video_t2v",
  "video_i2v",
  "video_talking",
  "tts",
  "music",
  "sfx",
];

export interface Provider {
  id: ID;
  kind: ProviderKind;
  label: string; // what the user called it, e.g. "My KIE key"
  apiKeyMasked: string; // never send the raw key to the browser
  baseUrl: string | null;
  capabilities: Capability[];
  /** For custom providers: notes the user typed ("this is a Replicate key for flux") */
  notes: string | null;
  createdAt: number;
}

// ─── Brands & Brain ─────────────────────────────────────────────────────────
export interface Brand {
  id: ID;
  name: string;
  slug: string;
  logoAssetId: ID | null;
  colors: string[]; // hex
  fonts: string[];
  website: string | null;
  createdAt: number;
}

export type BrainSection =
  | "overview" // what the brand is, story, mission, offer
  | "branding" // visual identity notes (colors/fonts live on Brand too)
  | "product"
  | "persona" // ICP / avatar
  | "angle"
  | "hook"
  | "competitor"
  | "voice" // tone of voice, words to use/avoid
  | "rule" // do / don't rules for ads (claims, compliance)
  | "insight"; // learnings, incl. ad performance from Meta

export const BRAIN_SECTIONS: BrainSection[] = [
  "overview",
  "branding",
  "product",
  "persona",
  "angle",
  "hook",
  "competitor",
  "voice",
  "rule",
  "insight",
];

export type BrainSource = "manual" | "agent" | "import" | "shopify" | "meta" | "adlibrary";

/**
 * One item in a Brain section. `data` is section-specific (see BrainData below)
 * but always JSON-serialisable; `body` is free text the agent and user both read.
 */
export interface BrainItem {
  id: ID;
  brandId: ID;
  section: BrainSection;
  title: string;
  body: string;
  data: Record<string, unknown>;
  source: BrainSource;
  sourceUrl: string | null;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Recommended `data` shapes per section (not enforced; agents should follow them). */
export interface ProductData {
  price?: string;
  url?: string;
  imageAssetIds?: ID[];
  benefits?: string[];
  features?: string[];
  objections?: string[];
  proof?: string[];
}
export interface PersonaData {
  age?: string;
  gender?: string;
  pains?: string[];
  desires?: string[];
  objections?: string[];
  language?: string[]; // phrases they actually use
  where?: string[]; // platforms / places
}
export interface AngleData {
  personaId?: ID;
  productId?: ID;
  enemy?: string; // the named problem/villain
  promise?: string;
  status?: "idea" | "approved" | "testing" | "winner" | "dead";
}
export interface HookData {
  angleId?: ID;
  type?: string; // question, callout, shock, story, proof…
  status?: "idea" | "approved" | "used" | "winner";
}
export interface CompetitorData {
  url?: string;
  adLibraryUrl?: string;
  notes?: string[];
  adAssetIds?: ID[];
  country?: string; // ISO code, e.g. "US"
}

// ─── Competitor ads (Competitors page) ─────────────────────────────────────
/** One ad a competitor is running (or ran), imported from the Meta Ad Library or added by hand. */
export interface CompetitorAd {
  id: ID;
  brandId: ID;
  competitorId: ID; // BrainItem id, section "competitor"
  libraryUrl: string | null; // link out (Ad Library / TikTok)
  startDate: string | null; // YYYY-MM-DD the ad started running
  /** Days it has been running, as recorded at import (long-running = likely working). */
  daysRunning: number | null;
  active: boolean;
  format: string; // "UGC talking head", "Static", …
  hook: string; // opening line / headline
  copy: string; // primary text
  platforms: string[]; // facebook, instagram, tiktok…
  /** Media paths relative to PHANTOM_HOME (serve with fileUrl). Not Library assets: they are someone else's ads. */
  screenshotPath: string | null;
  videoPath: string | null;
  notes: string;
  createdAt: number;
}

/** GET /api/competitors */
export interface CompetitorsView {
  competitors: (BrainItem & { ads: CompetitorAd[] })[];
  summary: {
    competitors: number;
    ads: number;
    formats: { format: string; count: number }[];
    /** Longest-running first, across every competitor. */
    longestRunning: (CompetitorAd & { competitor: string })[];
  };
}

// ─── Ads (Tree map: Product → Angle → Ad) ───────────────────────────────────
export type AdStatus = "idea" | "approved" | "in_production" | "ready" | "live" | "paused" | "winner" | "dead";
export const AD_STATUSES: AdStatus[] = ["idea", "approved", "in_production", "ready", "live", "paused", "winner", "dead"];
/** Where an ad came from: an idea (agent or manual), running on Meta, made in Phantom, … */
export type AdSource = "idea" | "meta" | "phantom" | "manual";

/**
 * An ad as the tree map sees it. Ideas and live ads live in the `ads` table; videos from the Create board
 * are shown alongside them (see /api/tree), so an ad can also point at a Video.
 */
export interface Ad {
  id: ID;
  brandId: ID;
  productId: ID | null; // BrainItem, section "product"
  angleId: ID | null; // BrainItem, section "angle"
  title: string;
  status: AdStatus;
  source: AdSource;
  format: string;
  hook: string;
  script: string;
  outline: string;
  assetId: ID | null; // the creative in the Library, if there is one
  videoId: ID | null; // the Create card that made it, if any
  libraryUrl: string | null; // Meta Ad Library / live ad link
  startDate: string | null;
  daysRunning: number | null;
  /** The ad it was modelled on. screenshotPath is relative to PHANTOM_HOME. */
  reference: { brand?: string; url?: string; screenshotPath?: string | null; why?: string } | null;
  /** Real numbers from Meta when connected. Never filled with made-up values. */
  metrics: { spend?: number; impressions?: number; ctr?: number; cpa?: number; roas?: number; purchases?: number } | null;
  /** Extras, e.g. translations: [{ language, hook, script }]. */
  data: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

/** GET /api/tree */
export interface TreeView {
  products: BrainItem[];
  angles: BrainItem[];
  /** Ads table rows plus Create-board videos (source "phantom", id = video id) not already linked to an ad. */
  ads: (Ad & { kind: "ad" | "video" })[];
  /** The Library assets the tree shows (ad creatives, product images), by id. */
  assets: Record<ID, Pick<Asset, "id" | "kind" | "name" | "width" | "height" | "durationSec">>;
  metaConnected: boolean;
}

// ─── Formats ────────────────────────────────────────────────────────────────
export interface Format {
  slug: string;
  label: string;
  oneLiner: string;
  defaultLengthSec: number;
  aspect: string;
  needs: Capability[];
  builtin: boolean;
  path: string; // absolute dir containing SKILL.md
  // Added by the engine (additive):
  description: string;
  optional: Capability[]; // used when available, never required
  stages: string[]; // script | audio | references | storyboard | video | edit | qc
  /** Capabilities in `needs` that no connected provider covers. Empty = ready to use. */
  missing?: Capability[];
}

// ─── Videos (cards on the Create board) ─────────────────────────────────────
/** Board columns, in order. */
export type VideoStage = "storyboard" | "references" | "generating" | "editing" | "completed";
export const VIDEO_STAGES: VideoStage[] = ["storyboard", "references", "generating", "editing", "completed"];
export const STAGE_LABEL: Record<VideoStage, string> = {
  storyboard: "Storyboard",
  references: "References",
  generating: "Generating videos",
  editing: "Editing",
  completed: "Completed",
};

/**
 * working       – an agent job is running on it (shimmer on the card)
 * needs_review  – storyboard + references are ready; waiting for the user (blue ring)
 * approved      – user approved; queued for render
 * done          – completed (blue ring until opened)
 * error         – last job failed (red dot; card shows the error + retry)
 * idle          – nothing running, nothing to review
 */
export type VideoStatus = "idle" | "working" | "needs_review" | "approved" | "done" | "error";

export interface VideoBrief {
  format: string; // format slug
  productId: ID | null; // BrainItem id
  personaId: ID | null;
  angleId: ID | null;
  hookIds: ID[]; // chosen hooks; >1 = make hook variations
  lengthSec: number;
  aspect: string; // "9:16" | "1:1" | "4:5" | "16:9"
  referenceVideoUrl: string | null;
  referenceAssetIds: ID[]; // videos/images from Library (uploaded refs land in Library first)
  notes: string;
  language: string; // "English"
  autoQc: boolean;
  /** Re-render scenes that fail QC automatically, up to this many times (0 = flag only). Spends credits. */
  qcRetries?: number;
}

export interface Scene {
  id: ID;
  index: number;
  durationSec: number;
  shot: string; // what we see
  dialogue: string; // spoken line / VO ("" if none)
  onScreenText: string;
  imagePrompt: string; // start frame / still prompt
  videoPrompt: string; // motion prompt for the video model
  referenceIds: ID[]; // Reference ids used by this scene
  startFrameAssetId: ID | null;
  clipAssetId: ID | null; // rendered clip
  brollAssetId: ID | null; // reused b-roll instead of generating
  status: "pending" | "generating" | "ready" | "failed";
  qc: QcResult | null;
}

export interface Reference {
  id: ID;
  kind: "character" | "product" | "set" | "style" | "other";
  name: string;
  prompt: string;
  assetId: ID | null; // generated or picked image
  status: "pending" | "generating" | "ready" | "failed";
}

export interface Storyboard {
  title: string;
  concept: string; // one paragraph
  hook: string;
  script: string; // full script, readable
  scenes: Scene[];
  references: Reference[];
  music: string; // direction
  captions: string; // caption style direction
  editNotes: string;
  hookVariants: { id: ID; hook: string; sceneOverride: Partial<Scene> | null }[];
}

export interface QcResult {
  pass: boolean;
  issues: string[];
  checkedAt: number;
}

export interface CostEstimate {
  lines: { label: string; provider: string; model: string; qty: number; unit: string; usd: number | null; credits: number | null }[];
  totalUsd: number | null;
  totalCredits: number | null;
}

export interface Video {
  id: ID;
  brandId: ID;
  title: string;
  stage: VideoStage;
  status: VideoStatus;
  attention: boolean; // blue ring
  brief: VideoBrief;
  storyboard: Storyboard | null;
  outputAssetId: ID | null; // final mp4 in Library
  thumbAssetId: ID | null;
  costEstimate: CostEstimate | null;
  costActualUsd: number;
  batchId: ID | null;
  error: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface VideoVersion {
  id: ID;
  videoId: ID;
  storyboard: Storyboard;
  note: string; // "AI edit: make scene 3 brighter", "Manual edit", "Regenerated script"
  createdAt: number;
}

// ─── Library ────────────────────────────────────────────────────────────────
export type AssetKind = "video" | "image" | "audio" | "doc";
export type AssetSource = "upload" | "generated" | "final" | "broll" | "shopify" | "meta" | "adlibrary" | "link";

export interface Asset {
  id: ID;
  brandId: ID;
  kind: AssetKind;
  source: AssetSource;
  name: string;
  /** Path relative to PHANTOM_HOME. Serve with /api/files/<path>. */
  path: string;
  thumbPath: string | null;
  mime: string;
  bytes: number;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  folder: string; // b-roll / library folder, e.g. "B-roll/Kitchen" ("" = root)
  tags: string[];
  description: string; // agent-written description, used for b-roll reuse search
  videoId: ID | null; // which video produced it
  sourceUrl: string | null;
  createdAt: number;
}

// ─── Jobs, logs, events ─────────────────────────────────────────────────────
export type JobKind =
  // brain
  | "brain.fill_from_links" // payload: { urls: string[], sections?: BrainSection[] }
  | "brain.import_file" // payload: { assetId: ID }
  | "brain.shopify_import" // payload: { storeUrl: string }
  | "brain.meta_performance" // payload: { days: number }
  | "brain.adlibrary" // payload: { query: string, competitorId?: ID }
  | "brain.generate_angles" // payload: { personaId?: ID, productId?: ID, count: number }
  | "brain.generate_hooks" // payload: { angleId: ID, count: number }
  | "brain.ai_edit" // payload: { itemId: ID, instruction: string }
  | "brain.learn" // payload: {} — fold performance + finished videos back into insights
  // videos
  | "video.plan" // script + storyboard + references, then needs_review. payload: {}
  | "video.ai_edit" // payload: { instruction: string, target?: { sceneId?: ID, referenceId?: ID, field?: string } }
  | "video.regenerate" // payload: { target: "script" | "storyboard" | { sceneId: ID, what: "image" | "clip" | "prompt" } | { referenceId: ID } }
  | "video.render" // after approval: clips → edit → QC → completed. payload: {}
  | "video.reedit" // re-run only the edit/assembly step. payload: { instruction?: string }
  // library
  | "library.tag" // payload: { assetId: ID }
  | "library.import_url" // payload: { url: string }
  // other
  | "chat.run" // payload: { messageId: ID }
  | "format.create" // payload: { description: string, assetIds: ID[] }
  | "provider.adapter" // payload: { providerId: ID }
  | "meta.publish"; // payload: { videoId: ID, adSetId: string, primaryText: string, headline: string }

export type JobStatus = "queued" | "running" | "done" | "error" | "cancelled";

export interface Job {
  id: ID;
  kind: JobKind;
  brandId: ID | null;
  videoId: ID | null;
  payload: Record<string, unknown>;
  status: JobStatus;
  progress: number; // 0..1
  label: string; // human readable, shown in UI ("Writing storyboard…")
  result: Record<string, unknown> | null;
  error: string | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface JobLog {
  id: number;
  jobId: ID;
  videoId: ID | null;
  ts: number;
  stream: "agent" | "tool" | "system" | "stderr";
  line: string;
}

export type EventType =
  | "video.updated"
  | "video.needs_review" // → toast + desktop notification
  | "video.completed" // → toast + desktop notification
  | "video.error"
  | "brain.updated"
  | "ad.updated" // ads (tree map) or competitor ads changed
  | "asset.created"
  | "asset.updated"
  | "job.updated"
  | "job.log"
  | "chat.message"
  | "cost.added";

export interface StudioEvent {
  id: number;
  ts: number;
  type: EventType;
  brandId: ID | null;
  videoId: ID | null;
  data: Record<string, unknown>;
}

export interface CostEntry {
  id: ID;
  brandId: ID | null;
  videoId: ID | null;
  providerId: ID | null;
  model: string;
  what: string;
  usd: number | null;
  credits: number | null;
  createdAt: number;
}

export interface ChatMessage {
  id: ID;
  brandId: ID | null;
  role: "user" | "assistant" | "system";
  content: string;
  jobId: ID | null;
  createdAt: number;
}

export interface Settings {
  agentCli: AgentCli | null;
  agentModel: string | null; // optional model flag for the CLI
  setupDone: boolean;
  activeBrandId: ID | null;
  notifications: boolean;
  maxParallelJobs: number;
}
