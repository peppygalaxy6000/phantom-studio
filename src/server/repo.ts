// Data access for everything. API routes, the worker and the `ps` agent tool all go through here,
// so every write emits the right event and the UI stays live.
import { nanoid } from "nanoid";
import { all, get, run, j, type Row } from "./db";
import type {
  Ad,
  Asset,
  Brand,
  BrainItem,
  BrainSection,
  ChatMessage,
  CompetitorAd,
  CostEntry,
  EventType,
  ID,
  Job,
  JobKind,
  JobLog,
  Provider,
  Settings,
  Storyboard,
  StudioEvent,
  Video,
  VideoBrief,
  VideoStage,
  VideoStatus,
  VideoVersion,
} from "@/lib/types";

export const newId = (prefix = "") => prefix + nanoid(12);
const now = () => Date.now();

// ─── Events ─────────────────────────────────────────────────────────────────
export function emit(type: EventType, opts: { brandId?: ID | null; videoId?: ID | null; data?: Record<string, unknown> } = {}) {
  run(
    "INSERT INTO events (ts, type, brand_id, video_id, data) VALUES (?,?,?,?,?)",
    now(),
    type,
    opts.brandId ?? null,
    opts.videoId ?? null,
    j.str(opts.data ?? {}),
  );
}
export function eventsSince(id: number, limit = 500): StudioEvent[] {
  return all<Row>("SELECT * FROM events WHERE id > ? ORDER BY id LIMIT ?", id, limit).map((r) => ({
    id: r.id as number,
    ts: r.ts as number,
    type: r.type as EventType,
    brandId: (r.brand_id as string) ?? null,
    videoId: (r.video_id as string) ?? null,
    data: j.parse(r.data, {}),
  }));
}
export function lastEventId(): number {
  return (get<{ m: number }>("SELECT COALESCE(MAX(id),0) m FROM events")?.m as number) ?? 0;
}

// ─── Settings ───────────────────────────────────────────────────────────────
const DEFAULT_SETTINGS: Settings = {
  agentCli: null,
  agentModel: null,
  setupDone: false,
  activeBrandId: null,
  notifications: true,
  maxParallelJobs: 3,
};
export function getSettings(): Settings {
  const rows = all<{ key: string; value: string }>("SELECT key, value FROM settings");
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) s[r.key] = j.parse(r.value, null);
  return s as unknown as Settings;
}
export function setSettings(patch: Partial<Settings>) {
  for (const [k, v] of Object.entries(patch)) {
    run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", k, j.str(v));
  }
}

// ─── Providers ──────────────────────────────────────────────────────────────
function mask(key: string) {
  return key.length <= 8 ? "••••" : key.slice(0, 4) + "••••" + key.slice(-4);
}
function toProvider(r: Row): Provider {
  return {
    id: r.id as string,
    kind: r.kind as Provider["kind"],
    label: r.label as string,
    apiKeyMasked: mask(r.api_key as string),
    baseUrl: (r.base_url as string) ?? null,
    capabilities: j.parse(r.capabilities, []),
    notes: (r.notes as string) ?? null,
    createdAt: r.created_at as number,
  };
}
export const providers = {
  list: (): Provider[] => all("SELECT * FROM providers ORDER BY created_at").map(toProvider),
  get: (id: ID) => {
    const r = get("SELECT * FROM providers WHERE id = ?", id);
    return r ? toProvider(r) : null;
  },
  /** Server-only: raw key for API calls. Never return to the browser. */
  secret: (id: ID): string | null => (get<{ api_key: string }>("SELECT api_key FROM providers WHERE id = ?", id)?.api_key as string) ?? null,
  create(p: Omit<Provider, "id" | "createdAt" | "apiKeyMasked"> & { apiKey: string }): Provider {
    const id = newId("prv_");
    run(
      "INSERT INTO providers (id, kind, label, api_key, base_url, capabilities, notes, created_at) VALUES (?,?,?,?,?,?,?,?)",
      id,
      p.kind,
      p.label,
      p.apiKey,
      p.baseUrl,
      j.str(p.capabilities),
      p.notes,
      now(),
    );
    return providers.get(id)!;
  },
  update(id: ID, patch: Partial<Omit<Provider, "id" | "createdAt" | "apiKeyMasked">> & { apiKey?: string }) {
    const cur = get("SELECT * FROM providers WHERE id = ?", id);
    if (!cur) return null;
    run(
      "UPDATE providers SET kind=?, label=?, api_key=?, base_url=?, capabilities=?, notes=? WHERE id=?",
      patch.kind ?? cur.kind,
      patch.label ?? cur.label,
      patch.apiKey ?? cur.api_key,
      patch.baseUrl !== undefined ? patch.baseUrl : cur.base_url,
      patch.capabilities ? j.str(patch.capabilities) : cur.capabilities,
      patch.notes !== undefined ? patch.notes : cur.notes,
      id,
    );
    return providers.get(id);
  },
  remove: (id: ID) => run("DELETE FROM providers WHERE id = ?", id),
};

// ─── Brands ─────────────────────────────────────────────────────────────────
function toBrand(r: Row): Brand {
  return {
    id: r.id as string,
    name: r.name as string,
    slug: r.slug as string,
    logoAssetId: (r.logo_asset_id as string) ?? null,
    colors: j.parse(r.colors, []),
    fonts: j.parse(r.fonts, []),
    website: (r.website as string) ?? null,
    createdAt: r.created_at as number,
  };
}
function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brand";
}
export const brands = {
  list: (): Brand[] => all("SELECT * FROM brands ORDER BY created_at").map(toBrand),
  get: (id: ID) => {
    const r = get("SELECT * FROM brands WHERE id = ?", id);
    return r ? toBrand(r) : null;
  },
  create(name: string, website: string | null = null): Brand {
    const id = newId("brd_");
    let slug = slugify(name);
    if (get("SELECT 1 FROM brands WHERE slug = ?", slug)) slug = `${slug}-${id.slice(-4).toLowerCase()}`;
    run("INSERT INTO brands (id, name, slug, website, created_at) VALUES (?,?,?,?,?)", id, name, slug, website, now());
    emit("brain.updated", { brandId: id, data: { brand: true } });
    return brands.get(id)!;
  },
  update(id: ID, patch: Partial<Pick<Brand, "name" | "logoAssetId" | "colors" | "fonts" | "website">>) {
    const b = brands.get(id);
    if (!b) return null;
    const n = { ...b, ...patch };
    run(
      "UPDATE brands SET name=?, logo_asset_id=?, colors=?, fonts=?, website=? WHERE id=?",
      n.name,
      n.logoAssetId,
      j.str(n.colors),
      j.str(n.fonts),
      n.website,
      id,
    );
    emit("brain.updated", { brandId: id, data: { brand: true } });
    return brands.get(id);
  },
  remove(id: ID) {
    for (const t of ["brain_items", "videos", "assets", "costs", "chat_messages", "integrations", "ads", "competitor_ads"]) run(`DELETE FROM ${t} WHERE brand_id = ?`, id);
    run("DELETE FROM brands WHERE id = ?", id);
  },
};

// ─── Brain ──────────────────────────────────────────────────────────────────
function toBrain(r: Row): BrainItem {
  return {
    id: r.id as string,
    brandId: r.brand_id as string,
    section: r.section as BrainSection,
    title: r.title as string,
    body: r.body as string,
    data: j.parse(r.data, {}),
    source: r.source as BrainItem["source"],
    sourceUrl: (r.source_url as string) ?? null,
    pinned: !!r.pinned,
    createdAt: r.created_at as number,
    updatedAt: r.updated_at as number,
  };
}
export const brain = {
  list(brandId: ID, section?: BrainSection): BrainItem[] {
    return (
      section
        ? all("SELECT * FROM brain_items WHERE brand_id=? AND section=? ORDER BY pinned DESC, created_at", brandId, section)
        : all("SELECT * FROM brain_items WHERE brand_id=? ORDER BY section, pinned DESC, created_at", brandId)
    ).map(toBrain);
  },
  get: (id: ID) => {
    const r = get("SELECT * FROM brain_items WHERE id = ?", id);
    return r ? toBrain(r) : null;
  },
  create(i: Pick<BrainItem, "brandId" | "section" | "title"> & Partial<Pick<BrainItem, "body" | "data" | "source" | "sourceUrl" | "pinned">>): BrainItem {
    const id = newId("brn_");
    const t = now();
    run(
      "INSERT INTO brain_items (id, brand_id, section, title, body, data, source, source_url, pinned, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      id,
      i.brandId,
      i.section,
      i.title,
      i.body ?? "",
      j.str(i.data ?? {}),
      i.source ?? "manual",
      i.sourceUrl ?? null,
      i.pinned ? 1 : 0,
      t,
      t,
    );
    emit("brain.updated", { brandId: i.brandId, data: { id, section: i.section, op: "create" } });
    return brain.get(id)!;
  },
  update(id: ID, patch: Partial<Pick<BrainItem, "title" | "body" | "data" | "section" | "pinned" | "source" | "sourceUrl">>) {
    const b = brain.get(id);
    if (!b) return null;
    const n = { ...b, ...patch };
    run(
      "UPDATE brain_items SET section=?, title=?, body=?, data=?, source=?, source_url=?, pinned=?, updated_at=? WHERE id=?",
      n.section,
      n.title,
      n.body,
      j.str(n.data),
      n.source,
      n.sourceUrl,
      n.pinned ? 1 : 0,
      now(),
      id,
    );
    emit("brain.updated", { brandId: b.brandId, data: { id, section: n.section, op: "update" } });
    return brain.get(id);
  },
  remove(id: ID) {
    const b = brain.get(id);
    if (!b) return;
    run("DELETE FROM brain_items WHERE id = ?", id);
    if (b.section === "competitor") run("DELETE FROM competitor_ads WHERE competitor_id = ?", id);
    emit("brain.updated", { brandId: b.brandId, data: { id, section: b.section, op: "delete" } });
  },
};

// ─── Videos ─────────────────────────────────────────────────────────────────
function toVideo(r: Row): Video {
  return {
    id: r.id as string,
    brandId: r.brand_id as string,
    title: r.title as string,
    stage: r.stage as VideoStage,
    status: r.status as VideoStatus,
    attention: !!r.attention,
    brief: j.parse(r.brief, {} as VideoBrief),
    storyboard: j.parse<Storyboard | null>(r.storyboard, null),
    outputAssetId: (r.output_asset_id as string) ?? null,
    thumbAssetId: (r.thumb_asset_id as string) ?? null,
    costEstimate: j.parse(r.cost_estimate, null),
    costActualUsd: (r.cost_actual_usd as number) ?? 0,
    batchId: (r.batch_id as string) ?? null,
    error: (r.error as string) ?? null,
    createdAt: r.created_at as number,
    updatedAt: r.updated_at as number,
  };
}
export const videos = {
  list: (brandId: ID): Video[] => all("SELECT * FROM videos WHERE brand_id = ? ORDER BY updated_at DESC", brandId).map(toVideo),
  get: (id: ID) => {
    const r = get("SELECT * FROM videos WHERE id = ?", id);
    return r ? toVideo(r) : null;
  },
  create(brandId: ID, title: string, brief: VideoBrief, batchId: ID | null = null): Video {
    const id = newId("vid_");
    const t = now();
    run(
      "INSERT INTO videos (id, brand_id, title, stage, status, attention, brief, batch_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
      id,
      brandId,
      title,
      "storyboard",
      "idle",
      0,
      j.str(brief),
      batchId,
      t,
      t,
    );
    emit("video.updated", { brandId, videoId: id, data: { op: "create" } });
    return videos.get(id)!;
  },
  /**
   * Patch a video. Pass `versionNote` when the storyboard changes to snapshot the previous one (undo history).
   * Status transitions to needs_review / done set the blue ring and fire the notification events.
   */
  update(
    id: ID,
    patch: Partial<Pick<Video, "title" | "stage" | "status" | "attention" | "brief" | "storyboard" | "outputAssetId" | "thumbAssetId" | "costEstimate" | "error">>,
    versionNote?: string,
  ): Video | null {
    const v = videos.get(id);
    if (!v) return null;
    if (patch.storyboard && versionNote && v.storyboard) {
      run(
        "INSERT INTO video_versions (id, video_id, storyboard, note, created_at) VALUES (?,?,?,?,?)",
        newId("ver_"),
        id,
        j.str(v.storyboard),
        versionNote,
        now(),
      );
    }
    const n = { ...v, ...patch };
    if (patch.status === "needs_review" || patch.status === "done") n.attention = patch.attention ?? true;
    run(
      "UPDATE videos SET title=?, stage=?, status=?, attention=?, brief=?, storyboard=?, output_asset_id=?, thumb_asset_id=?, cost_estimate=?, error=?, updated_at=? WHERE id=?",
      n.title,
      n.stage,
      n.status,
      n.attention ? 1 : 0,
      j.str(n.brief),
      n.storyboard ? j.str(n.storyboard) : null,
      n.outputAssetId,
      n.thumbAssetId,
      n.costEstimate ? j.str(n.costEstimate) : null,
      n.error,
      now(),
      id,
    );
    emit("video.updated", { brandId: v.brandId, videoId: id, data: { stage: n.stage, status: n.status } });
    if (patch.status && patch.status !== v.status) {
      if (patch.status === "needs_review") emit("video.needs_review", { brandId: v.brandId, videoId: id, data: { title: n.title } });
      if (patch.status === "done") emit("video.completed", { brandId: v.brandId, videoId: id, data: { title: n.title } });
      if (patch.status === "error") emit("video.error", { brandId: v.brandId, videoId: id, data: { title: n.title, error: n.error } });
    }
    return videos.get(id);
  },
  addCost(id: ID, usd: number) {
    run("UPDATE videos SET cost_actual_usd = cost_actual_usd + ? WHERE id = ?", usd, id);
  },
  remove(id: ID) {
    const v = videos.get(id);
    if (!v) return;
    run("DELETE FROM videos WHERE id = ?", id);
    run("DELETE FROM video_versions WHERE video_id = ?", id);
    run("UPDATE jobs SET status='cancelled' WHERE video_id = ? AND status IN ('queued','running')", id);
    emit("video.updated", { brandId: v.brandId, videoId: id, data: { op: "delete" } });
  },
  versions: (id: ID): VideoVersion[] =>
    all("SELECT * FROM video_versions WHERE video_id = ? ORDER BY created_at DESC", id).map((r) => ({
      id: r.id as string,
      videoId: r.video_id as string,
      storyboard: j.parse(r.storyboard, {} as Storyboard),
      note: r.note as string,
      createdAt: r.created_at as number,
    })),
  restore(id: ID, versionId: ID) {
    const ver = get("SELECT * FROM video_versions WHERE id = ? AND video_id = ?", versionId, id);
    if (!ver) return null;
    return videos.update(id, { storyboard: j.parse(ver.storyboard, null) }, "Before restoring an earlier version");
  },
};

// ─── Assets ─────────────────────────────────────────────────────────────────
function toAsset(r: Row): Asset {
  return {
    id: r.id as string,
    brandId: r.brand_id as string,
    kind: r.kind as Asset["kind"],
    source: r.source as Asset["source"],
    name: r.name as string,
    path: r.path as string,
    thumbPath: (r.thumb_path as string) ?? null,
    mime: r.mime as string,
    bytes: r.bytes as number,
    durationSec: (r.duration_sec as number) ?? null,
    width: (r.width as number) ?? null,
    height: (r.height as number) ?? null,
    folder: r.folder as string,
    tags: j.parse(r.tags, []),
    description: r.description as string,
    videoId: (r.video_id as string) ?? null,
    sourceUrl: (r.source_url as string) ?? null,
    createdAt: r.created_at as number,
  };
}
export const assets = {
  list(brandId: ID, f: { kind?: Asset["kind"]; source?: Asset["source"]; folder?: string; q?: string } = {}): Asset[] {
    const where = ["brand_id = ?"];
    const p: unknown[] = [brandId];
    if (f.kind) (where.push("kind = ?"), p.push(f.kind));
    if (f.source) (where.push("source = ?"), p.push(f.source));
    if (f.folder !== undefined) (where.push("(folder = ? OR folder LIKE ?)"), p.push(f.folder, f.folder + "/%"));
    if (f.q) (where.push("(name LIKE ? OR tags LIKE ? OR description LIKE ?)"), p.push(`%${f.q}%`, `%${f.q}%`, `%${f.q}%`));
    return all(`SELECT * FROM assets WHERE ${where.join(" AND ")} ORDER BY created_at DESC`, ...p).map(toAsset);
  },
  get: (id: ID) => {
    const r = get("SELECT * FROM assets WHERE id = ?", id);
    return r ? toAsset(r) : null;
  },
  create(a: Omit<Asset, "id" | "createdAt">): Asset {
    const id = newId("ast_");
    run(
      "INSERT INTO assets (id, brand_id, kind, source, name, path, thumb_path, mime, bytes, duration_sec, width, height, folder, tags, description, video_id, source_url, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id,
      a.brandId,
      a.kind,
      a.source,
      a.name,
      a.path,
      a.thumbPath,
      a.mime,
      a.bytes,
      a.durationSec,
      a.width,
      a.height,
      a.folder,
      j.str(a.tags),
      a.description,
      a.videoId,
      a.sourceUrl,
      now(),
    );
    emit("asset.created", { brandId: a.brandId, videoId: a.videoId, data: { id, kind: a.kind, source: a.source } });
    return assets.get(id)!;
  },
  update(id: ID, patch: Partial<Pick<Asset, "name" | "folder" | "tags" | "description" | "thumbPath" | "durationSec" | "width" | "height" | "source">>) {
    const a = assets.get(id);
    if (!a) return null;
    const n = { ...a, ...patch };
    run(
      "UPDATE assets SET name=?, folder=?, tags=?, description=?, thumb_path=?, duration_sec=?, width=?, height=?, source=? WHERE id=?",
      n.name,
      n.folder,
      j.str(n.tags),
      n.description,
      n.thumbPath,
      n.durationSec,
      n.width,
      n.height,
      n.source,
      id,
    );
    emit("asset.updated", { brandId: a.brandId, data: { id } });
    return assets.get(id);
  },
  remove(id: ID) {
    const a = assets.get(id);
    if (!a) return null;
    run("DELETE FROM assets WHERE id = ?", id);
    emit("asset.updated", { brandId: a.brandId, data: { id, op: "delete" } });
    return a; // caller deletes the file
  },
  folders: (brandId: ID): string[] =>
    all<{ folder: string }>("SELECT DISTINCT folder FROM assets WHERE brand_id = ? AND folder != '' ORDER BY folder", brandId).map((r) => r.folder),
};

// ─── Jobs ───────────────────────────────────────────────────────────────────
function toJob(r: Row): Job {
  return {
    id: r.id as string,
    kind: r.kind as JobKind,
    brandId: (r.brand_id as string) ?? null,
    videoId: (r.video_id as string) ?? null,
    payload: j.parse(r.payload, {}),
    status: r.status as Job["status"],
    progress: r.progress as number,
    label: r.label as string,
    result: j.parse(r.result, null),
    error: (r.error as string) ?? null,
    createdAt: r.created_at as number,
    startedAt: (r.started_at as number) ?? null,
    finishedAt: (r.finished_at as number) ?? null,
  };
}
export const jobs = {
  /** The ONE way to start background work. The worker picks it up. */
  enqueue(kind: JobKind, opts: { brandId?: ID | null; videoId?: ID | null; payload?: Record<string, unknown>; label?: string } = {}): Job {
    const id = newId("job_");
    run(
      "INSERT INTO jobs (id, kind, brand_id, video_id, payload, status, label, created_at) VALUES (?,?,?,?,?,?,?,?)",
      id,
      kind,
      opts.brandId ?? null,
      opts.videoId ?? null,
      j.str(opts.payload ?? {}),
      "queued",
      opts.label ?? kind,
      now(),
    );
    if (opts.videoId) {
      const v = videos.get(opts.videoId);
      if (v && v.status !== "working") videos.update(opts.videoId, { status: "working", error: null, attention: false });
    }
    emit("job.updated", { brandId: opts.brandId, videoId: opts.videoId, data: { id, kind, status: "queued" } });
    return jobs.get(id)!;
  },
  get: (id: ID) => {
    const r = get("SELECT * FROM jobs WHERE id = ?", id);
    return r ? toJob(r) : null;
  },
  list(f: { brandId?: ID; videoId?: ID; status?: Job["status"][]; limit?: number } = {}): Job[] {
    const where: string[] = ["1=1"];
    const p: unknown[] = [];
    if (f.brandId) (where.push("brand_id = ?"), p.push(f.brandId));
    if (f.videoId) (where.push("video_id = ?"), p.push(f.videoId));
    if (f.status?.length) (where.push(`status IN (${f.status.map(() => "?").join(",")})`), p.push(...f.status));
    return all(`SELECT * FROM jobs WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT ?`, ...p, f.limit ?? 100).map(toJob);
  },
  update(id: ID, patch: Partial<Pick<Job, "status" | "progress" | "label" | "result" | "error" | "startedAt" | "finishedAt">>) {
    const jb = jobs.get(id);
    if (!jb) return null;
    const n = { ...jb, ...patch };
    run(
      "UPDATE jobs SET status=?, progress=?, label=?, result=?, error=?, started_at=?, finished_at=? WHERE id=?",
      n.status,
      n.progress,
      n.label,
      n.result ? j.str(n.result) : null,
      n.error,
      n.startedAt,
      n.finishedAt,
      id,
    );
    emit("job.updated", { brandId: jb.brandId, videoId: jb.videoId, data: { id, kind: jb.kind, status: n.status, progress: n.progress, label: n.label } });
    return jobs.get(id);
  },
  cancel(id: ID) {
    return jobs.update(id, { status: "cancelled", finishedAt: now() });
  },
  log(jobId: ID, videoId: ID | null, stream: JobLog["stream"], line: string) {
    run("INSERT INTO job_logs (job_id, video_id, ts, stream, line) VALUES (?,?,?,?,?)", jobId, videoId, now(), stream, line.slice(0, 4000));
    emit("job.log", { videoId, data: { jobId, stream, line: line.slice(0, 500) } });
  },
  logs(f: { jobId?: ID; videoId?: ID; afterId?: number; limit?: number }): JobLog[] {
    const where = ["id > ?"];
    const p: unknown[] = [f.afterId ?? 0];
    if (f.jobId) (where.push("job_id = ?"), p.push(f.jobId));
    if (f.videoId) (where.push("video_id = ?"), p.push(f.videoId));
    return all(`SELECT * FROM job_logs WHERE ${where.join(" AND ")} ORDER BY id LIMIT ?`, ...p, f.limit ?? 1000).map((r) => ({
      id: r.id as number,
      jobId: r.job_id as string,
      videoId: (r.video_id as string) ?? null,
      ts: r.ts as number,
      stream: r.stream as JobLog["stream"],
      line: r.line as string,
    }));
  },
};

// ─── Costs ──────────────────────────────────────────────────────────────────
export const costs = {
  add(c: Omit<CostEntry, "id" | "createdAt">) {
    run(
      "INSERT INTO costs (id, brand_id, video_id, provider_id, model, what, usd, credits, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      newId("cst_"),
      c.brandId,
      c.videoId,
      c.providerId,
      c.model,
      c.what,
      c.usd,
      c.credits,
      now(),
    );
    if (c.videoId && c.usd) videos.addCost(c.videoId, c.usd);
    emit("cost.added", { brandId: c.brandId, videoId: c.videoId, data: { usd: c.usd, credits: c.credits, model: c.model } });
  },
  list: (f: { brandId?: ID; videoId?: ID }): CostEntry[] => {
    const where = ["1=1"];
    const p: unknown[] = [];
    if (f.brandId) (where.push("brand_id = ?"), p.push(f.brandId));
    if (f.videoId) (where.push("video_id = ?"), p.push(f.videoId));
    return all(`SELECT * FROM costs WHERE ${where.join(" AND ")} ORDER BY created_at DESC`, ...p).map((r) => ({
      id: r.id as string,
      brandId: (r.brand_id as string) ?? null,
      videoId: (r.video_id as string) ?? null,
      providerId: (r.provider_id as string) ?? null,
      model: r.model as string,
      what: r.what as string,
      usd: (r.usd as number) ?? null,
      credits: (r.credits as number) ?? null,
      createdAt: r.created_at as number,
    }));
  },
  totals(brandId: ID) {
    return get<{ usd: number; credits: number }>(
      "SELECT COALESCE(SUM(usd),0) usd, COALESCE(SUM(credits),0) credits FROM costs WHERE brand_id = ?",
      brandId,
    )!;
  },
};

// ─── Chat ───────────────────────────────────────────────────────────────────
export const chat = {
  list: (brandId: ID | null, limit = 200): ChatMessage[] =>
    all("SELECT * FROM chat_messages WHERE brand_id IS ? ORDER BY created_at DESC LIMIT ?", brandId, limit)
      .map((r) => ({
        id: r.id as string,
        brandId: (r.brand_id as string) ?? null,
        role: r.role as ChatMessage["role"],
        content: r.content as string,
        jobId: (r.job_id as string) ?? null,
        createdAt: r.created_at as number,
      }))
      .reverse(),
  add(m: Omit<ChatMessage, "id" | "createdAt">): ChatMessage {
    const id = newId("msg_");
    run("INSERT INTO chat_messages (id, brand_id, role, content, job_id, created_at) VALUES (?,?,?,?,?,?)", id, m.brandId, m.role, m.content, m.jobId, now());
    emit("chat.message", { brandId: m.brandId, data: { id, role: m.role } });
    return { ...m, id, createdAt: now() };
  },
  setJob: (id: ID, jobId: ID) => run("UPDATE chat_messages SET job_id = ? WHERE id = ?", jobId, id),
};

// ─── Integrations (optional Shopify / Meta) ─────────────────────────────────
export const integrations = {
  get<T = Record<string, unknown>>(kind: "shopify" | "meta", brandId: ID): T | null {
    const r = get<{ config: string }>("SELECT config FROM integrations WHERE kind = ? AND brand_id = ?", kind, brandId);
    return r ? j.parse<T | null>(r.config, null) : null;
  },
  set(kind: "shopify" | "meta", brandId: ID, config: Record<string, unknown> | null) {
    if (!config) return run("DELETE FROM integrations WHERE kind = ? AND brand_id = ?", kind, brandId);
    run(
      "INSERT INTO integrations (kind, brand_id, config, updated_at) VALUES (?,?,?,?) ON CONFLICT(kind, brand_id) DO UPDATE SET config = excluded.config, updated_at = excluded.updated_at",
      kind,
      brandId,
      j.str(config),
      now(),
    );
  },
};

// ─── Library folders (manual, possibly empty) ───────────────────────────────
// Added by the Library builder. Folders that hold assets are derived from assets.folder;
// this keeps user-created folders that are still empty.
export const libraryFolders = {
  list(brandId: ID): string[] {
    const r = get<{ value: string }>("SELECT value FROM settings WHERE key = ?", `libraryFolders:${brandId}`);
    return j.parse<string[]>(r?.value, []);
  },
  save(brandId: ID, folders: string[]) {
    const uniq = Array.from(new Set(folders.filter(Boolean))).sort();
    run(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      `libraryFolders:${brandId}`,
      j.str(uniq),
    );
    emit("asset.updated", { brandId, data: { folders: true } });
  },
  /** Rename a folder (and its subfolders) everywhere: assets + manual list. */
  rename(brandId: ID, from: string, to: string) {
    run(
      "UPDATE assets SET folder = ? || substr(folder, ?) WHERE brand_id = ? AND (folder = ? OR folder LIKE ?)",
      to,
      from.length + 1,
      brandId,
      from,
      from + "/%",
    );
    libraryFolders.save(
      brandId,
      libraryFolders.list(brandId).map((f) => (f === from || f.startsWith(from + "/") ? to + f.slice(from.length) : f)),
    );
  },
  /** Delete a folder: its assets move to the parent folder. */
  remove(brandId: ID, folder: string) {
    const parent = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) : "";
    run(
      "UPDATE assets SET folder = ? || substr(folder, ?) WHERE brand_id = ? AND (folder = ? OR folder LIKE ?)",
      parent,
      parent ? folder.length + 1 : folder.length + 2,
      brandId,
      folder,
      folder + "/%",
    );
    libraryFolders.save(
      brandId,
      libraryFolders.list(brandId).filter((f) => f !== folder && !f.startsWith(folder + "/")),
    );
  },
};

// Added by the chat builder: clear a brand's chat history ("New chat").
export function clearChat(brandId: ID | null) {
  run("DELETE FROM chat_messages WHERE brand_id IS ?", brandId);
  emit("chat.message", { brandId, data: { cleared: true } });
}

// ─── Ads (tree map) ─────────────────────────────────────────────────────────
// Added for the Tree map: ideas and live ads, each under a product and (optionally) an angle.
function toAd(r: Row): Ad {
  return {
    id: r.id as string,
    brandId: r.brand_id as string,
    productId: (r.product_id as string) ?? null,
    angleId: (r.angle_id as string) ?? null,
    title: r.title as string,
    status: r.status as Ad["status"],
    source: r.source as Ad["source"],
    format: r.format as string,
    hook: r.hook as string,
    script: r.script as string,
    outline: r.outline as string,
    assetId: (r.asset_id as string) ?? null,
    videoId: (r.video_id as string) ?? null,
    libraryUrl: (r.library_url as string) ?? null,
    startDate: (r.start_date as string) ?? null,
    daysRunning: (r.days_running as number) ?? null,
    reference: j.parse(r.reference, null),
    metrics: j.parse(r.metrics, null),
    data: j.parse(r.data, {}),
    createdAt: r.created_at as number,
    updatedAt: r.updated_at as number,
  };
}
type AdInput = Pick<Ad, "brandId" | "title"> & Partial<Omit<Ad, "id" | "brandId" | "title" | "createdAt" | "updatedAt">>;
export const ads = {
  list: (brandId: ID): Ad[] => all("SELECT * FROM ads WHERE brand_id = ? ORDER BY created_at", brandId).map(toAd),
  get: (id: ID) => {
    const r = get("SELECT * FROM ads WHERE id = ?", id);
    return r ? toAd(r) : null;
  },
  create(a: AdInput): Ad {
    const id = newId("ad_");
    const t = now();
    run(
      "INSERT INTO ads (id, brand_id, product_id, angle_id, title, status, source, format, hook, script, outline, asset_id, video_id, library_url, start_date, days_running, reference, metrics, data, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id,
      a.brandId,
      a.productId ?? null,
      a.angleId ?? null,
      a.title,
      a.status ?? "idea",
      a.source ?? "idea",
      a.format ?? "",
      a.hook ?? "",
      a.script ?? "",
      a.outline ?? "",
      a.assetId ?? null,
      a.videoId ?? null,
      a.libraryUrl ?? null,
      a.startDate ?? null,
      a.daysRunning ?? null,
      a.reference ? j.str(a.reference) : null,
      a.metrics ? j.str(a.metrics) : null,
      j.str(a.data ?? {}),
      t,
      t,
    );
    emit("ad.updated", { brandId: a.brandId, data: { id, op: "create" } });
    return ads.get(id)!;
  },
  update(id: ID, patch: Partial<Omit<Ad, "id" | "brandId" | "createdAt" | "updatedAt">>) {
    const a = ads.get(id);
    if (!a) return null;
    const n = { ...a, ...patch };
    run(
      "UPDATE ads SET product_id=?, angle_id=?, title=?, status=?, source=?, format=?, hook=?, script=?, outline=?, asset_id=?, video_id=?, library_url=?, start_date=?, days_running=?, reference=?, metrics=?, data=?, updated_at=? WHERE id=?",
      n.productId,
      n.angleId,
      n.title,
      n.status,
      n.source,
      n.format,
      n.hook,
      n.script,
      n.outline,
      n.assetId,
      n.videoId,
      n.libraryUrl,
      n.startDate,
      n.daysRunning,
      n.reference ? j.str(n.reference) : null,
      n.metrics ? j.str(n.metrics) : null,
      j.str(n.data ?? {}),
      now(),
      id,
    );
    emit("ad.updated", { brandId: a.brandId, data: { id, op: "update" } });
    return ads.get(id);
  },
  remove(id: ID) {
    const a = ads.get(id);
    if (!a) return;
    run("DELETE FROM ads WHERE id = ?", id);
    emit("ad.updated", { brandId: a.brandId, data: { id, op: "delete" } });
  },
};

// ─── Competitor ads (Competitors page) ──────────────────────────────────────
function toCompetitorAd(r: Row): CompetitorAd {
  return {
    id: r.id as string,
    brandId: r.brand_id as string,
    competitorId: r.competitor_id as string,
    libraryUrl: (r.library_url as string) ?? null,
    startDate: (r.start_date as string) ?? null,
    daysRunning: (r.days_running as number) ?? null,
    active: !!r.active,
    format: r.format as string,
    hook: r.hook as string,
    copy: r.copy as string,
    platforms: j.parse(r.platforms, []),
    screenshotPath: (r.screenshot_path as string) ?? null,
    videoPath: (r.video_path as string) ?? null,
    notes: r.notes as string,
    createdAt: r.created_at as number,
  };
}
type CompetitorAdInput = Pick<CompetitorAd, "brandId" | "competitorId"> & Partial<Omit<CompetitorAd, "id" | "brandId" | "competitorId" | "createdAt">>;
export const competitorAds = {
  /** Longest-running first. */
  list: (brandId: ID, competitorId?: ID): CompetitorAd[] =>
    (competitorId
      ? all("SELECT * FROM competitor_ads WHERE brand_id = ? AND competitor_id = ? ORDER BY COALESCE(days_running, -1) DESC, created_at", brandId, competitorId)
      : all("SELECT * FROM competitor_ads WHERE brand_id = ? ORDER BY COALESCE(days_running, -1) DESC, created_at", brandId)
    ).map(toCompetitorAd),
  get: (id: ID) => {
    const r = get("SELECT * FROM competitor_ads WHERE id = ?", id);
    return r ? toCompetitorAd(r) : null;
  },
  /** Adds an ad, or updates the one with the same libraryUrl for this competitor. */
  upsert(a: CompetitorAdInput): CompetitorAd {
    const dup = a.libraryUrl
      ? get<{ id: string }>("SELECT id FROM competitor_ads WHERE competitor_id = ? AND library_url = ?", a.competitorId, a.libraryUrl)
      : undefined;
    const cur = dup ? competitorAds.get(dup.id) : null;
    const n = { active: true, format: "", hook: "", copy: "", platforms: [], notes: "", ...(cur ?? {}), ...a };
    const id = cur?.id ?? newId("cad_");
    run(
      "INSERT INTO competitor_ads (id, brand_id, competitor_id, library_url, start_date, days_running, active, format, hook, copy, platforms, screenshot_path, video_path, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET library_url=excluded.library_url, start_date=excluded.start_date, days_running=excluded.days_running, active=excluded.active, format=excluded.format, hook=excluded.hook, copy=excluded.copy, platforms=excluded.platforms, screenshot_path=excluded.screenshot_path, video_path=excluded.video_path, notes=excluded.notes",
      id,
      n.brandId,
      n.competitorId,
      n.libraryUrl ?? null,
      n.startDate ?? null,
      n.daysRunning ?? null,
      n.active ? 1 : 0,
      n.format,
      n.hook,
      n.copy,
      j.str(n.platforms),
      n.screenshotPath ?? null,
      n.videoPath ?? null,
      n.notes,
      cur?.createdAt ?? now(),
    );
    emit("ad.updated", { brandId: n.brandId, data: { id, competitorId: n.competitorId } });
    return competitorAds.get(id)!;
  },
  remove(id: ID) {
    const a = competitorAds.get(id);
    if (!a) return;
    run("DELETE FROM competitor_ads WHERE id = ?", id);
    emit("ad.updated", { brandId: a.brandId, data: { id, op: "delete" } });
  },
};
