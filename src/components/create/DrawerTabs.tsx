"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eye, Film, History, Megaphone, Plus, RotateCcw, Sparkles, Trash2, Wand2 } from "lucide-react";
import { Badge, Button, EmptyState, Field, IconButton, Input, Modal, Spinner, Textarea, cx, useToast } from "@/components/ui";
import { api, assetUrl, useApi, useLive } from "@/lib/client";
import type { Job, JobLog, Storyboard, VideoVersion } from "@/lib/types";
import type { DrawerCtx } from "./VideoDrawer";
import { AutoText, InstructionModal } from "./StoryboardTab";
import { timeAgo } from "./shared";

// ─── Hooks ──────────────────────────────────────────────────────────────────
export function HooksTab({ ctx }: { ctx: DrawerCtx }) {
  const { sb, edit, act } = ctx;
  const [more, setMore] = useState(false);
  if (!sb) return <div className="py-16 text-center text-sm text-ink-3">Hooks are written with the storyboard.</div>;
  const variants = sb.hookVariants ?? [];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between">
        <div>
          <div className="font-serif text-xl">Hooks</div>
          <p className="text-sm text-ink-3">Each variant gets its own final cut with the same body, so you can test openings against each other.</p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            icon={<Plus className="size-3.5" />}
            onClick={() => edit((s) => void (s.hookVariants = [...(s.hookVariants ?? []), { id: "hk_" + Math.random().toString(36).slice(2, 9), hook: "", sceneOverride: null }]))}
          >
            Add variant
          </Button>
          <Button size="sm" variant="ai" icon={<Sparkles className="size-3.5" />} onClick={() => setMore(true)}>
            Write more with AI
          </Button>
        </div>
      </div>
      <div className="glass flex items-start gap-3 p-4">
        <Badge tone="violet" className="mt-1.5 shrink-0">
          Main
        </Badge>
        <AutoText className="font-serif !text-[19px]" value={sb.hook} onChange={(v) => edit((s) => void (s.hook = v))} placeholder="Main hook" />
      </div>
      {variants.map((h, i) => (
        <div key={h.id} className="glass flex items-start gap-3 p-4">
          <Badge className="mt-1.5 shrink-0">Hook {i + 2}</Badge>
          <div className="flex-1">
            <AutoText
              className="font-serif !text-[19px]"
              value={h.hook}
              onChange={(v) => edit((s) => void (s.hookVariants.find((x) => x.id === h.id)!.hook = v))}
              placeholder="Alternative opening line"
            />
            {h.sceneOverride && <div className="px-2 text-xs text-ink-3">Uses a different first scene.</div>}
          </div>
          <IconButton
            label="Make this the main hook"
            onClick={() =>
              edit((s) => {
                const v = s.hookVariants.find((x) => x.id === h.id)!;
                [s.hook, v.hook] = [v.hook, s.hook];
              })
            }
          >
            <RotateCcw className="size-3.5" />
          </IconButton>
          <IconButton label="Delete variant" className="hover:!text-bad" onClick={() => edit((s) => void (s.hookVariants = s.hookVariants.filter((x) => x.id !== h.id)))}>
            <Trash2 className="size-3.5" />
          </IconButton>
        </div>
      ))}
      <InstructionModal
        open={more}
        onClose={() => setMore(false)}
        title="Write more hooks"
        cta="Write hooks"
        placeholder="e.g. 3 more: one question, one bold claim, one callout to busy moms"
        onSubmit={(instruction) => act("video.ai_edit", { instruction: `Add hook variations to storyboard.hookVariants: ${instruction}`, target: { field: "hookVariants" } }, "Writing hook variations…")}
      />
    </div>
  );
}

// ─── Final ──────────────────────────────────────────────────────────────────
export function FinalTab({ ctx }: { ctx: DrawerCtx }) {
  const { video, assets, act, options } = ctx;
  const finals = assets.filter((a) => a.source === "final" && a.kind === "video");
  const [cur, setCur] = useState<string | null>(null);
  const [reedit, setReedit] = useState(false);
  const [publish, setPublish] = useState(false);
  const shownId = cur ?? video.outputAssetId ?? finals[0]?.id ?? null;
  if (!shownId)
    return (
      <EmptyState
        icon={<Film className="size-5" />}
        title={video.stage === "completed" ? "No final file" : "Not rendered yet"}
        body={
          video.stage === "completed"
            ? "The video completed but no final file was saved. Re-run the edit."
            : "Once you approve the storyboard, the agent generates every clip, edits them together with captions and music, checks the result and puts it here."
        }
        action={
          video.stage === "completed" ? (
            <Button variant="ai" icon={<Sparkles className="size-4" />} onClick={() => act("video.render", {}, "Re-rendering…").catch(() => {})}>
              Render again
            </Button>
          ) : undefined
        }
      />
    );
  const shown = finals.find((a) => a.id === shownId);
  return (
    <div className="grid grid-cols-[minmax(0,380px)_1fr] gap-6">
      <div className="flex flex-col gap-3">
        <div className="overflow-hidden rounded-2xl bg-black shadow-[var(--shadow-glass-lg)]">
          <video key={shownId} src={assetUrl(shownId)} controls playsInline className="aspect-[9/16] w-full object-contain" />
        </div>
        {finals.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {finals.map((a) => (
              <button
                key={a.id}
                onClick={() => setCur(a.id)}
                className={cx("rounded-full border px-3 py-1 text-[12px] transition", a.id === shownId ? "border-violet-300 bg-violet-100 text-violet-800" : "border-line-2 bg-white hover:border-violet-300")}
              >
                {a.name.replace(video.title, "").replace(/^[\s–-]+/, "") || "Main"}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <div>
          <div className="font-serif text-2xl">{shown?.name ?? video.title}</div>
          <div className="mt-1 text-sm text-ink-3">
            {shown?.durationSec ? `${shown.durationSec.toFixed(1)}s · ` : ""}
            {shown?.width && shown?.height ? `${shown.width}×${shown.height} · ` : ""}
            Saved to the Library
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${assetUrl(shownId)}?download=1`} className="inline-flex h-9.5 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-medium text-white transition hover:bg-ink-2">
            <Download className="size-4" /> Download
          </a>
          <Button variant="ai" icon={<Wand2 className="size-4" />} onClick={() => setReedit(true)}>
            Re-edit with AI
          </Button>
          <Button icon={<Megaphone className="size-4" />} onClick={() => setPublish(true)}>
            Publish to Meta (paused)
          </Button>
          <Link href="/library" className="inline-flex h-9.5 items-center rounded-xl px-3 text-sm font-medium text-ink-3 hover:bg-ink/5 hover:text-ink">
            Open Library
          </Link>
        </div>
        {video.storyboard?.scenes.some((s) => s.qc) && (
          <div className="glass p-4">
            <div className="label-caps mb-2">Quality check</div>
            <ul className="flex flex-col gap-1 text-[13px]">
              {video.storyboard.scenes.map((s) =>
                s.qc ? (
                  <li key={s.id} className="flex gap-2">
                    <span className={s.qc.pass ? "text-ok" : "text-warn"}>{s.qc.pass ? "✓" : "!"}</span>
                    <span className="text-ink-2">
                      Scene {s.index + 1}: {s.qc.pass ? "passed" : s.qc.issues.join("; ")}
                    </span>
                  </li>
                ) : null,
              )}
            </ul>
          </div>
        )}
      </div>
      <InstructionModal
        open={reedit}
        onClose={() => setReedit(false)}
        title="Re-edit the final cut"
        cta="Re-edit"
        placeholder="e.g. faster cuts in the first 3 seconds, bigger captions, music 20% quieter"
        onSubmit={(instruction) => act("video.reedit", { instruction }, "Re-editing the final cut…")}
      />
      <PublishModal open={publish} onClose={() => setPublish(false)} connected={!!options?.metaConnected} onSubmit={(p) => act("meta.publish", p, "Publishing to Meta (paused)…")} />
    </div>
  );
}

function PublishModal({
  open,
  onClose,
  connected,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  connected: boolean;
  onSubmit: (p: Record<string, unknown>) => Promise<void>;
}) {
  const [adSetId, setAdSetId] = useState("");
  const [primaryText, setPrimaryText] = useState("");
  const [headline, setHeadline] = useState("");
  const [busy, setBusy] = useState(false);
  if (!connected)
    return (
      <Modal
        open={open}
        onClose={onClose}
        width={480}
        title="Connect Meta first"
        sub="Publishing uploads the video to an ad set you choose as a paused ad, so nothing spends until you turn it on."
        footer={
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Link href="/brain?connect=meta" className="inline-flex h-9.5 items-center rounded-xl bg-ink px-4 text-sm font-medium text-white hover:bg-ink-2">
              Connect Meta
            </Link>
          </>
        }
      >
        <p className="text-sm text-ink-3">Meta is optional. You can always download the video and upload it yourself.</p>
      </Modal>
    );
  return (
    <Modal
      open={open}
      onClose={onClose}
      width={540}
      title="Publish to Meta (paused)"
      sub="Creates a paused ad in the ad set you pick. Nothing spends until you turn it on in Ads Manager."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={!adSetId.trim()}
            onClick={async () => {
              setBusy(true);
              try {
                await onSubmit({ adSetId: adSetId.trim(), primaryText, headline });
                onClose();
              } catch {
                /* toast shown */
              } finally {
                setBusy(false);
              }
            }}
          >
            Publish paused
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Ad set ID" hint="Ads Manager → the ad set → its ID.">
          <Input value={adSetId} onChange={(e) => setAdSetId(e.target.value)} placeholder="1202…" />
        </Field>
        <Field label="Primary text">
          <Textarea rows={3} value={primaryText} onChange={(e) => setPrimaryText(e.target.value)} placeholder="Leave empty and the agent writes it from the Brain" />
        </Field>
        <Field label="Headline">
          <Input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Optional" />
        </Field>
      </div>
    </Modal>
  );
}

// ─── Agent log ──────────────────────────────────────────────────────────────
export function LogTab({ videoId, jobs }: { videoId: string; jobs: Job[] }) {
  const [lines, setLines] = useState<JobLog[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [follow, setFollow] = useState(true);
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // One fetch at a time; events that arrive mid-fetch trigger one more pass (no duplicate lines).
  const inFlight = useRef(false);
  const again = useRef(false);
  const fetchMore = useCallback(async () => {
    if (inFlight.current) {
      again.current = true;
      return;
    }
    inFlight.current = true;
    try {
      do {
        again.current = false;
        const more = await api<JobLog[]>(`/api/videos/${videoId}/logs?after=${last.current}`);
        const fresh = more.filter((m) => m.id > last.current);
        if (fresh.length) {
          last.current = fresh[fresh.length - 1].id;
          setLines((l) => [...l, ...fresh].slice(-3000));
        }
      } while (again.current);
    } finally {
      inFlight.current = false;
      setLoaded(true);
    }
  }, [videoId]);
  useEffect(() => {
    fetchMore();
  }, [fetchMore]);
  useLive(["job.log"], (e) => {
    if (e.videoId !== videoId) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(fetchMore, 120);
  });
  useEffect(() => {
    if (follow && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines, follow]);
  const jobLabel = new Map(jobs.map((j) => [j.id, j.label]));
  let prevJob = "";
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="font-serif text-xl">Agent log</div>
        <span className="text-xs text-ink-3">Everything the agent and its tools did on this video, live.</span>
        <label className="ml-auto flex items-center gap-1.5 text-xs text-ink-3">
          <input type="checkbox" className="accent-violet-600" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
          Follow
        </label>
      </div>
      <div
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          setFollow(el.scrollHeight - el.scrollTop - el.clientHeight < 40);
        }}
        className="min-h-[420px] flex-1 overflow-y-auto rounded-2xl border border-[#2a2833] bg-[#16151c] p-4 font-mono text-[12px] leading-[1.65] text-[#d9d6e6] shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]"
      >
        {!loaded ? (
          <Spinner className="text-violet-300" />
        ) : lines.length === 0 ? (
          <div className="text-[#8c88a0]">No output yet. Logs appear here as soon as the agent starts.</div>
        ) : (
          lines.map((l) => {
            const header = l.jobId !== prevJob;
            prevJob = l.jobId;
            return (
              <div key={l.id}>
                {header && (
                  <div className="mt-3 mb-1 border-t border-white/10 pt-2 text-[11px] tracking-wide text-[#b1a3e6] uppercase first:mt-0 first:border-0 first:pt-0">
                    ▸ {jobLabel.get(l.jobId) ?? l.jobId}
                  </div>
                )}
                <div className="flex gap-3 whitespace-pre-wrap break-words">
                  <span className="shrink-0 text-[#5f5b72]">{new Date(l.ts).toLocaleTimeString([], { hour12: false })}</span>
                  <span
                    className={cx(
                      l.stream === "stderr" && "text-[#ff8f8f]",
                      l.stream === "tool" && "text-[#8ec5ff]",
                      l.stream === "system" && "text-[#b1a3e6]",
                    )}
                  >
                    {l.line}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ─── Versions ───────────────────────────────────────────────────────────────
export function VersionsTab({ videoId, current }: { videoId: string; current: Storyboard | null }) {
  const { data, loading, reload } = useApi<VideoVersion[]>(`/api/videos/${videoId}/versions`, ["video.updated"]);
  const [preview, setPreview] = useState<VideoVersion | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const { push } = useToast();
  const restore = async (v: VideoVersion) => {
    setBusy(v.id);
    try {
      await api(`/api/videos/${videoId}/versions`, { method: "POST", body: { versionId: v.id } });
      push({ title: "Version restored", body: "The version you replaced was saved too, so this is undoable.", tone: "success" });
      setPreview(null);
      reload();
    } catch (e) {
      push({ title: "Couldn't restore", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  if (loading) return <Spinner />;
  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="font-serif text-xl">Versions</div>
        <p className="text-sm text-ink-3">A snapshot is saved before every AI change and every editing session. Restore any of them.</p>
      </div>
      <div className="glass flex items-center gap-3 px-4 py-3">
        <span className="size-2 rounded-full bg-ok" />
        <span className="text-sm font-medium">Current</span>
        <span className="text-sm text-ink-3">{current ? `${current.scenes.length} scenes · “${current.hook.slice(0, 80)}”` : "No storyboard"}</span>
      </div>
      {!data?.length ? (
        <div className="rounded-2xl border border-dashed border-line-2 py-10 text-center text-sm text-ink-3">No earlier versions yet.</div>
      ) : (
        data.map((v) => (
          <div key={v.id} className="glass flex items-center gap-3 px-4 py-3">
            <History className="size-4 text-ink-3" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-ink">{v.note}</div>
              <div className="truncate text-xs text-ink-3">
                {timeAgo(v.createdAt)} · {v.storyboard.scenes?.length ?? 0} scenes · “{v.storyboard.hook?.slice(0, 90)}”
              </div>
            </div>
            <Button size="sm" variant="ghost" icon={<Eye className="size-3.5" />} onClick={() => setPreview(v)}>
              Preview
            </Button>
            <Button size="sm" icon={<RotateCcw className="size-3.5" />} loading={busy === v.id} onClick={() => restore(v)}>
              Restore
            </Button>
          </div>
        ))
      )}
      <Modal
        open={!!preview}
        onClose={() => setPreview(null)}
        width={720}
        title={preview?.note}
        sub={preview ? new Date(preview.createdAt).toLocaleString() : undefined}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Close
            </Button>
            <Button variant="primary" loading={!!preview && busy === preview.id} onClick={() => preview && restore(preview)}>
              Restore this version
            </Button>
          </>
        }
      >
        {preview && (
          <div className="flex flex-col gap-3 text-sm">
            <div className="font-serif text-xl">“{preview.storyboard.hook}”</div>
            <p className="text-ink-2">{preview.storyboard.concept}</p>
            <ol className="flex flex-col gap-2">
              {preview.storyboard.scenes?.map((s, i) => (
                <li key={s.id} className="glass-inset px-3 py-2">
                  <div className="text-xs text-ink-3">
                    Scene {i + 1} · {s.durationSec}s
                  </div>
                  <div className="text-ink">{s.shot}</div>
                  {s.dialogue && <div className="font-serif text-ink-2 italic">“{s.dialogue}”</div>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </Modal>
    </div>
  );
}
