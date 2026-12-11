# Phantom Studio — architecture & contracts

This file is the contract between the parts. Change it only when the contract really changes.

## Processes
```
npm start ─┬─ Next.js app (UI + API routes)          src/app/**
           └─ Worker (job runner)                     src/server/worker/**  (run with tsx)
Agent CLI (claude / codex / grok), spawned by the worker per job
           └─ calls the `ps` tool over bash:          bin/ps.ts → src/server/tool/**
All three share one SQLite file:  $PHANTOM_HOME/studio.db   (node:sqlite, WAL)
```
- `PHANTOM_HOME` defaults to `~/PhantomStudio`. Media lives in `$PHANTOM_HOME/brands/<slug>/…`.
  `assets.path` is stored **relative to PHANTOM_HOME** (`paths.ts: relPath/absPath`).
- Live UI: every repo write calls `emit()` → `events` table → `/api/events` (SSE) → `useLive()` / `useApi(url, refreshOn)`.
  The worker and `ps` tool write through the same repo, so their progress shows up live with no extra wiring.

## Layers (who may import what)
| Layer | Files | Rule |
|---|---|---|
| Types | `src/lib/types.ts` | Shared, no Node imports. Add fields, don't rename. |
| Data | `src/server/db.ts`, `src/server/repo.ts` | The ONLY place SQL lives. All writes go through `repo.*` so events fire. |
| HTTP helpers | `src/server/http.ts` (`route`, `ok`, `fail`, `body`, `HttpError`) | Wrap every route handler in `route()`. Errors → `{ error }` JSON. |
| UI kit | `src/components/ui/index.tsx` | Build every screen from these. Add primitives there, not one-offs. |
| Client data | `src/lib/client.tsx` (`api`, `useApi`, `useLive`, `useStudio`, `assetUrl`, `assetThumbUrl`, `fileUrl`) | |
| Providers | `src/server/providers/**` | Generation APIs. Interface below. |
| Media | `src/server/media/**` | ffmpeg: probe, thumbs, frames, assemble, captions. Interface below. |
| Formats | `src/server/formats.ts` | Loads `skills/formats/*/SKILL.md` + `$PHANTOM_HOME/formats/*`. |
| Agent runner | `src/server/agent/**` | Spawns the user's CLI headless with a prompt + allowed tools. |
| Worker | `src/server/worker/**` | Polls `jobs`, runs one handler per `JobKind`. |
| Tool | `bin/ps.ts`, `src/server/tool/**` | CLI the agent calls to read/write studio state and generate media. |

## Tree map & Competitors (added)
- Tables `ads` (ideas / live ads under a product + angle) and `competitor_ads` (a competitor's ads; media paths relative to PHANTOM_HOME, not Library assets). Repo: `ads`, `competitorAds`. Event: `ad.updated`.
- Read models in `src/server/views.ts`: `GET /api/tree` (products, angles, ads + Create videos, assets used) and `GET /api/competitors` (competitors with ads + summary).
- Writes: `/api/ads`, `/api/ads/:id`, `POST /api/competitors/ads`, `DELETE /api/competitors/ads/:id`; agent: `./phantom ad …`, `./phantom competitor …`.

## Next.js 16 notes
- `cacheComponents` is OFF (local, fully dynamic app). Don't export `dynamic`/`revalidate` from routes.
- Route handler params are a Promise: `{ params }: { params: Promise<{ id: string }> }` → `const { id } = await params`.
- Docs for this exact version: `node_modules/next/dist/docs/`. Read before using an API you're unsure of.

## Background work = jobs
Anything slow or agentic is a job: `jobs.enqueue(kind, { brandId, videoId, payload, label })`.
API routes never call the agent or providers directly. `JobKind` and payloads are listed in `types.ts`.
- Enqueuing on a video sets it to `status: "working"` (card shimmer).
- The worker sets `progress`/`label` as it goes, writes logs with `jobs.log()` (shown in the card's terminal), and
  on finish updates the video (`stage`, `status`). Errors: `videos.update(id, { status: "error", error })`.
- `GET /api/jobs?videoId=…|brandId=…` and `POST /api/jobs/:id/cancel` (engine owns these routes).

## Video lifecycle (Create board)
```
create (POST /api/videos)  → stage storyboard, enqueue video.plan
video.plan   : agent writes script + storyboard (stage: storyboard) → generates reference images (stage: references)
               → cost estimate → status needs_review  (blue ring + toast + desktop notification)
user edits   : PATCH /api/videos/:id { storyboard, versionNote: "Manual edit" }  (snapshots a version)
AI edits     : enqueue video.ai_edit / video.regenerate (works at any stage)
approve      : POST /api/videos/:id/approve → status approved, enqueue video.render
video.render : stage generating (clips per scene, b-roll reuse) → stage editing (assemble: cuts, captions, music)
               → QC (if brief.autoQc: transcript vs script, visual checks; flags failed scenes; auto re-render only if brief.qcRetries > 0)
               → final mp4 saved as Asset{source:"final"} → stage completed, status done (blue ring + notification)
open card    : PATCH /api/videos/:id { attention: false }
```
Hook variations: `storyboard.hookVariants`; render produces one final per variant (asset names "… – Hook 2").

## Providers interface (`src/server/providers/index.ts`)
```ts
export interface GenRequest {
  capability: Capability;
  prompt: string;
  providerId?: ID;            // force a provider; else pickProvider(capability)
  model?: string;             // provider model id; else the provider's default for the capability
  images?: string[];          // absolute paths: references / start frame (image_edit, video_i2v, video_talking)
  endImage?: string;          // absolute path (video_i2v)
  durationSec?: number;
  aspect?: string;            // "9:16" …
  withAudio?: boolean;        // video models with native audio
  voiceId?: string;           // tts
  text?: string;              // tts / talking
  lyrics?: string; style?: string; instrumental?: boolean;  // music
  n?: number;
}
export interface GenResult { files: string[]; providerId: ID; model: string; usd: number | null; credits: number | null; }
export function generate(req: GenRequest, opts: { outDir: string; log?: (s: string) => void; signal?: AbortSignal }): Promise<GenResult>;
export function estimate(req: GenRequest): { providerId: ID | null; model: string; usd: number | null; credits: number | null };
export function pickProvider(cap: Capability): Provider | null;
export function testProvider(providerId: ID): Promise<{ ok: boolean; message: string }>;
export function modelsFor(kind: ProviderKind): { capability: Capability; model: string; label: string; default?: boolean }[];
export function transcribe(file: string): Promise<{ text: string; words?: { w: string; start: number; end: number }[] } | null>; // any provider with STT
```
Built-in kinds: `kie`, `fal`, `google`, `openai`, `elevenlabs`. `custom` providers are served by an adapter the agent
writes to `$PHANTOM_HOME/adapters/<providerId>.mjs` (job `provider.adapter`), exporting `generate(req, opts)`.
`generate` records cost with `costs.add()` itself when `opts` includes brand/video context (pass `ctx: { brandId, videoId, what }`).

## Media interface (`src/server/media/index.ts`)
```ts
export function hasFfmpeg(): Promise<boolean>;
export function probe(file: string): Promise<{ durationSec: number | null; width: number | null; height: number | null; hasAudio: boolean }>;
export function thumbnail(file: string, out: string): Promise<string>;            // jpg
export function frames(file: string, outDir: string, everySec: number): Promise<string[]>;
export function contactSheet(file: string, out: string, cols?: number): Promise<string>;
export interface AssembleSpec {
  clips: { file: string; trimStart?: number; trimEnd?: number; volume?: number }[];
  aspect: string; width: number; height: number;
  voiceover?: string; music?: { file: string; volume: number };
  captions?: { words: { w: string; start: number; end: number }[]; style: "tiktok" | "bold" | "minimal"; position: "lower" | "center" };
  out: string;
}
export function assemble(spec: AssembleSpec, log?: (s: string) => void): Promise<string>;
export function importFile(brand: Brand, srcAbs: string, opts: Partial<Asset> & { kind?: AssetKind; move?: boolean }): Promise<Asset>; // copies into brand dir, probes, thumbs, creates Asset
```

## The `phantom` tool (agent ↔ studio; entry bin/ps.ts)
The agent CLI runs with cwd = a job workdir and calls `./phantom <command> [--json '{...}']`. Every command prints JSON.
Minimum commands: `context` (brand + brain + format skill path + video), `brain list|add|update|delete`,
`video get|set-storyboard|set-stage|log`, `gen image|video|tts|music` (wraps providers.generate, saves an Asset),
`library search|import|tag`, `fetch <url>` (page text), `cost estimate`, `chat reply`, `format create`.
The engine writes `docs/TOOL.md` with the full reference; agent prompts include it.

## UI rules
- White glass on the violet-tinted canvas. Surfaces: `.glass` / `.glass-strong` / `.glass-inset`.
- Headings: `font-serif` (Instrument Serif). Body: Inter Tight. Code/logs: `font-mono`.
- Accent = violet (`violet-600`). Agentic buttons use `<Button variant="ai">` with the Sparkles icon.
- Attention (needs review / completed) = **blue** ring: class `ring-attention`. Working = `shimmer` overlay.
- Every button must work. No dead buttons, no "coming soon". If a thing needs a key/connection the user hasn't set,
  the button opens the place to set it (with an explanation), never fails silently.
- Never use `alert/confirm/prompt`. Use `useConfirm()` and toasts (`useToast().push`).
- Empty states teach: say what the section is for and offer both "Fill with AI" and "Add manually".

## Ownership while building (parallel agents)
| Area | Owns |
|---|---|
| Engine | `src/server/{worker,agent,tool,formats.ts}`, `bin/**`, `scripts/**`, `src/app/api/{jobs,formats,agent,costs}/**`, `docs/TOOL.md`, package.json scripts |
| Providers & media | `src/server/{providers,media}/**`, `src/app/api/providers/**`, `src/app/api/integrations/**` |
| Brain | `src/app/brain/**`, `src/components/brain/**`, `src/app/api/brain/**` |
| Create | `src/app/create/**`, `src/components/create/**`, `src/app/api/videos/**` |
| Library, chat, setup, settings | `src/app/{library,setup,settings}/**`, `src/components/{library,chat,setup,settings}/**`, `src/components/shell/slots.tsx`, `src/app/api/{assets,chat,upload}/**` (except `assets/[id]/file|thumb`, already done) |
Shared files (`types.ts`, `repo.ts`, `db.ts`, `ui/index.tsx`, `client.tsx`, this doc): additive changes only, and say so in your report.
