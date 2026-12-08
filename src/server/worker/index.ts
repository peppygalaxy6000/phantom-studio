// The job runner. Polls the `jobs` table, runs up to settings.maxParallelJobs at once (never two on the same
// video), honours cancels, and recovers jobs that were running when the app last stopped.
import type { Job, JobKind } from "@/lib/types";
import { all, run } from "@/server/db";
import { getSettings, jobs, videos } from "@/server/repo";
import { runAgentTask } from "./agentTask";
import { UserFacingError } from "./pipeline";
import type { Handler, HandlerCtx } from "./types";
import * as V from "./handlers/video";
import * as B from "./handlers/brain";
import * as M from "./handlers/misc";

export const HANDLERS: Record<JobKind, Handler> = {
  "brain.fill_from_links": B.fillFromLinks,
  "brain.import_file": B.importFileToBrain,
  "brain.shopify_import": B.shopifyImport,
  "brain.meta_performance": B.metaPerformanceJob,
  "brain.adlibrary": B.adLibraryJob,
  "brain.generate_angles": B.generateAngles,
  "brain.generate_hooks": B.generateHooks,
  "brain.ai_edit": B.brainAiEdit,
  "brain.learn": B.brainLearn,
  "video.plan": V.videoPlan,
  "video.ai_edit": V.videoAiEdit,
  "video.regenerate": V.videoRegenerate,
  "video.render": V.videoRender,
  "video.reedit": V.videoReedit,
  "library.tag": M.libraryTag,
  "library.import_url": M.libraryImportUrl,
  "chat.run": M.chatRun,
  "format.create": M.formatCreate,
  "provider.adapter": M.providerAdapter,
  "meta.publish": M.metaPublish,
};

const running = new Map<string, { job: Job; ctrl: AbortController }>();
let shuttingDown = false;

function recover() {
  const stuck = all<{ id: string }>("SELECT id FROM jobs WHERE status = 'running'");
  for (const s of stuck) {
    run("UPDATE jobs SET status = 'queued', started_at = NULL, progress = 0 WHERE id = ?", s.id);
    jobs.log(s.id, null, "system", "The app stopped while this job was running; it was put back in the queue.");
  }
  if (stuck.length) console.log(`[worker] re-queued ${stuck.length} interrupted job(s)`);
}

async function execute(job: Job) {
  const ctrl = new AbortController();
  running.set(job.id, { job, ctrl });
  const startedAt = Date.now();
  jobs.update(job.id, { status: "running", startedAt, progress: 0.01 });
  if (job.videoId && videos.get(job.videoId)?.status !== "working") videos.update(job.videoId, { status: "working", attention: false, error: null });
  const h: HandlerCtx = {
    job,
    signal: ctrl.signal,
    log: (line) => jobs.log(job.id, job.videoId, "system", line),
    progress: (p, label) => jobs.update(job.id, { progress: Math.max(0, Math.min(1, p)), ...(label ? { label } : {}) }),
    agent: (task, opts) => runAgentTask({ job, signal: ctrl.signal }, task, opts),
  };
  try {
    const handler = HANDLERS[job.kind];
    if (!handler) throw new UserFacingError(`Unknown job type ${job.kind}`);
    await handler(h);
    if (ctrl.signal.aborted) throw new Error("Cancelled");
    jobs.update(job.id, { status: "done", progress: 1, finishedAt: Date.now() });
    // A video job that ended without settling the card → don't leave it shimmering.
    if (job.videoId) {
      const v = videos.get(job.videoId);
      if (v?.status === "working" && !hasOtherJobs(job)) videos.update(job.videoId, { status: v.stage === "completed" ? "done" : v.storyboard ? "needs_review" : "idle" });
    }
  } catch (e) {
    if (shuttingDown) {
      run("UPDATE jobs SET status = 'queued', started_at = NULL WHERE id = ?", job.id);
      return;
    }
    const cancelled = ctrl.signal.aborted || jobs.get(job.id)?.status === "cancelled";
    const msg = cancelled ? "Cancelled" : e instanceof UserFacingError ? e.message : `${(e as Error).message || e}`;
    if (!(e instanceof UserFacingError) && !cancelled) console.error(`[worker] ${job.kind} ${job.id}`, e);
    jobs.log(job.id, job.videoId, "system", cancelled ? "Cancelled." : `✗ ${msg}`);
    jobs.update(job.id, { status: cancelled ? "cancelled" : "error", error: cancelled ? null : msg, finishedAt: Date.now() });
    if (job.videoId && videos.get(job.videoId) && !hasOtherJobs(job)) {
      const v = videos.get(job.videoId)!;
      if (cancelled) videos.update(job.videoId, { status: v.stage === "completed" ? "done" : v.storyboard ? "needs_review" : "idle", attention: false });
      else videos.update(job.videoId, { status: "error", error: msg });
    }
  } finally {
    running.delete(job.id);
  }
}

function hasOtherJobs(job: Job) {
  return all("SELECT 1 FROM jobs WHERE video_id = ? AND id != ? AND status IN ('queued','running') LIMIT 1", job.videoId, job.id).length > 0;
}

function tick() {
  // Cancels requested from the UI.
  for (const { job, ctrl } of running.values()) {
    if (!ctrl.signal.aborted && jobs.get(job.id)?.status === "cancelled") {
      jobs.log(job.id, job.videoId, "system", "Cancelling…");
      ctrl.abort();
    }
  }
  const max = Math.max(1, getSettings().maxParallelJobs || 3);
  if (running.size >= max) return;
  const busyVideos = new Set([...running.values()].map((r) => r.job.videoId).filter(Boolean));
  const queued = jobs.list({ status: ["queued"], limit: 200 }).reverse(); // oldest first
  for (const j of queued) {
    if (running.size >= max) break;
    if (j.videoId && busyVideos.has(j.videoId)) continue;
    // Claim atomically (another worker process could be running).
    const claimed = run("UPDATE jobs SET status = 'running' WHERE id = ? AND status = 'queued'", j.id);
    if (!claimed.changes) continue;
    if (j.videoId) busyVideos.add(j.videoId);
    void execute({ ...j, status: "running" });
  }
}

export function startWorker(intervalMs = 700) {
  recover();
  console.log("[worker] ready");
  const t = setInterval(() => {
    try {
      tick();
    } catch (e) {
      console.error("[worker] tick failed", e);
    }
  }, intervalMs);
  const stop = () => {
    clearInterval(t);
    shuttingDown = true;
    for (const { job } of running.values()) run("UPDATE jobs SET status = 'queued', started_at = NULL WHERE id = ?", job.id);
    for (const { ctrl } of running.values()) ctrl.abort();
    setTimeout(() => process.exit(0), 1500).unref();
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  return stop;
}
