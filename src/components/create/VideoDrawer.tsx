"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Film,
  History,
  Image as ImageIcon,
  ListVideo,
  MoreHorizontal,
  RotateCcw,
  Sparkles,
  Square,
  SquareTerminal,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { Badge, Button, Drawer, IconButton, Input, Menu, Modal, Spinner, cx, useConfirm, useToast } from "@/components/ui";
import { api, useApi } from "@/lib/client";
import { STAGE_LABEL, VIDEO_STAGES, type Asset, type Format, type Job, type Storyboard } from "@/lib/types";
import { STATUS_META, formatLabel, money, type CreateOptions, type VideoCard, estimateText, estimatePartial } from "./shared";
import { StoryboardTab } from "./StoryboardTab";
import { ReferencesTab } from "./ReferencesTab";
import { FinalTab, HooksTab, LogTab, VersionsTab } from "./DrawerTabs";

type Tab = "storyboard" | "references" | "hooks" | "final" | "log" | "versions";
export interface DrawerCtx {
  video: VideoCard;
  sb: Storyboard | null;
  /** Apply a manual edit to the storyboard; autosaves (debounced) with a version snapshot. */
  edit: (fn: (sb: Storyboard) => void) => void;
  /** Enqueue an agentic action on this video. */
  act: (kind: string, payload: Record<string, unknown>, label?: string) => Promise<void>;
  assets: Asset[];
  options: CreateOptions | undefined;
  formats: Format[];
  locked: boolean; // agent is working: edits would be overwritten
}

export function VideoDrawer({
  videoId,
  onClose,
  formats,
  options,
  onDuplicated,
}: {
  videoId: string | null;
  onClose: () => void;
  formats: Format[];
  options: CreateOptions | undefined;
  onDuplicated: (v: VideoCard) => void;
}) {
  return (
    <Drawer open={!!videoId} onClose={onClose} width={1080}>
      {videoId && <DrawerBody key={videoId} videoId={videoId} onClose={onClose} formats={formats} options={options} onDuplicated={onDuplicated} />}
    </Drawer>
  );
}

function DrawerBody({
  videoId,
  onClose,
  formats,
  options,
  onDuplicated,
}: {
  videoId: string;
  onClose: () => void;
  formats: Format[];
  options: CreateOptions | undefined;
  onDuplicated: (v: VideoCard) => void;
}) {
  const { push } = useToast();
  const { confirm, dialog } = useConfirm();
  const { data, error, reload } = useApi<{ video: VideoCard; jobs: Job[]; assets: Asset[] }>(`/api/videos/${videoId}`, [
    "video.updated",
    "job.updated",
    "asset.created",
    "cost.added",
  ]);
  const video = data?.video;
  const [tabPick, setTab] = useState<Tab | null>(null);
  // Local draft only while the user has unsaved edits; otherwise show the server's storyboard.
  const [draft, setDraft] = useState<Storyboard | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [aiText, setAiText] = useState("");
  const [approveOpen, setApproveOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<Storyboard | null>(null);


  // Opening a card clears its blue ring.
  const cleared = useRef(false);
  useEffect(() => {
    if (video?.attention && !cleared.current) {
      cleared.current = true;
      api(`/api/videos/${videoId}`, { method: "PATCH", body: { attention: false } }).catch(() => {});
    }
  }, [video?.attention, videoId]);


  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const next = pending.current;
    if (!next) return;
    pending.current = null;
    setSaving("saving");
    try {
      await api(`/api/videos/${videoId}`, { method: "PATCH", body: { storyboard: next, versionNote: "Manual edit" } });
      setSaving("saved");
      if (!pending.current) {
        await reload();
        if (!pending.current) setDraft(null);
      }
    } catch (e) {
      push({ title: "Couldn't save", body: (e as Error).message, tone: "error" });
      setSaving("idle");
    }
  }, [videoId, push, reload]);

  // Save on unmount.
  useEffect(() => () => void flush(), [flush]);

  const serverSb = video?.storyboard ?? null;
  const edit = useCallback(
    (fn: (s: Storyboard) => void) => {
      setDraft((cur) => {
        const base = cur ?? serverSb;
        if (!base) return cur;
        const next = structuredClone(base);
        fn(next);
        next.scenes.forEach((s, i) => (s.index = i));
        pending.current = next;
        return next;
      });
      setSaving("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush, serverSb],
  );

  const act = useCallback(
    async (kind: string, payload: Record<string, unknown>, label?: string) => {
      await flush();
      try {
        await api(`/api/videos/${videoId}/actions`, { method: "POST", body: { kind, payload, label } });
        push({ title: label ?? "Agent started", body: "Follow along in the Agent log.", tone: "info" });
      } catch (e) {
        push({ title: "Couldn't start that", body: (e as Error).message, tone: "error" });
        throw e;
      }
    },
    [videoId, flush, push],
  );

  const post = async (path: string, label: string) => {
    setBusy(path);
    try {
      await flush();
      const r = await api<VideoCard>(`/api/videos/${videoId}/${path}`, { method: "POST" });
      await reload();
      return r;
    } catch (e) {
      push({ title: `Couldn't ${label}`, body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  if (error && !video)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-ink-3">
        {error}
        <Button onClick={onClose}>Close</Button>
      </div>
    );
  if (!video)
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="size-6" />
      </div>
    );

  const sb = draft ?? video.storyboard;
  const tab: Tab = tabPick ?? (video.stage === "completed" ? "final" : "storyboard");
  const working = video.status === "working" || !!video.job;
  const stageIdx = VIDEO_STAGES.indexOf(video.stage);
  const canApprove = !working && !!sb?.scenes?.length && (video.status === "needs_review" || (video.status === "idle" && stageIdx <= 1));
  const ctx: DrawerCtx = { video, sb, edit, act, assets: data.assets, options, formats, locked: working };

  const TABS: { id: Tab; label: string; icon: typeof Film; count?: number }[] = [
    { id: "storyboard", label: "Storyboard", icon: ListVideo, count: sb?.scenes.length },
    { id: "references", label: "References", icon: ImageIcon, count: sb?.references.length },
    { id: "hooks", label: "Hooks", icon: Type, count: sb ? 1 + (sb.hookVariants?.length ?? 0) : undefined },
    { id: "final", label: "Final", icon: Film },
    { id: "log", label: "Agent log", icon: SquareTerminal },
    { id: "versions", label: "Versions", icon: History },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div className="border-b border-line px-6 pt-4 pb-3">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center gap-2">
              <Badge tone="violet">{formatLabel(formats, video.brief.format)}</Badge>
              <Badge tone={STATUS_META[video.status].tone}>{STATUS_META[video.status].label}</Badge>
              <span className="text-xs text-ink-3">
                {video.brief.lengthSec}s · {video.brief.aspect}
              </span>
              {saving !== "idle" && (
                <span className="flex items-center gap-1 text-xs text-ink-3">
                  {saving === "saving" ? <Spinner className="size-3" /> : <Check className="size-3 text-ok" />}
                  {saving === "saving" ? "Saving…" : "Saved"}
                </span>
              )}
            </div>
            <TitleInput
              key={video.title}
              value={video.title}
              onSave={(title) => api(`/api/videos/${videoId}`, { method: "PATCH", body: { title } }).catch((e) => push({ title: "Couldn't rename", body: e.message, tone: "error" }))}
            />
          </div>
          <div className="flex shrink-0 items-center gap-2 pt-1">
            <div className="mr-1 text-right text-xs leading-tight text-ink-3">
              <div>
                Estimate{" "}
                <b className="font-medium text-ink-2">
                  {video.costEstimate ? estimateText(video.costEstimate.totalUsd, video.costEstimate.totalCredits, estimatePartial(video.costEstimate.lines)) : "—"}
                </b>
              </div>
              <div>
                Spent <b className="font-medium text-ink-2">{money(video.costActualUsd)}</b>
              </div>
            </div>
            {working && (
              <Button size="sm" variant="secondary" icon={<Square className="size-3.5" />} loading={busy === "cancel"} onClick={() => post("cancel", "cancel")}>
                Stop
              </Button>
            )}
            {video.status === "error" && (
              <Button size="sm" icon={<RotateCcw className="size-3.5" />} loading={busy === "retry"} onClick={() => post("retry", "retry")}>
                Retry
              </Button>
            )}
            {canApprove && (
              <Button size="sm" variant="ai" icon={<Sparkles className="size-3.5" />} onClick={() => setApproveOpen(true)}>
                Approve & generate
              </Button>
            )}
            <Menu
              trigger={
                <IconButton label="More">
                  <MoreHorizontal className="size-4" />
                </IconButton>
              }
              items={[
                {
                  label: "Duplicate",
                  icon: <Copy className="size-3.5" />,
                  onClick: async () => {
                    const v = await post("duplicate", "duplicate");
                    if (v) onDuplicated(v);
                  },
                },
                {
                  label: "Rewrite storyboard from scratch",
                  icon: <RotateCcw className="size-3.5" />,
                  onClick: () => act("video.regenerate", { target: "storyboard" }, "Rewriting the storyboard…").catch(() => {}),
                },
                "sep",
                {
                  label: "Delete video",
                  icon: <Trash2 className="size-3.5" />,
                  danger: true,
                  onClick: async () => {
                    if (!(await confirm("Delete this video?", "The card and its history are removed. Finished files stay in the Library."))) return;
                    await api(`/api/videos/${videoId}`, { method: "DELETE" });
                    onClose();
                  },
                },
              ]}
            />
            <IconButton label="Close" onClick={onClose}>
              <X className="size-4" />
            </IconButton>
          </div>
        </div>
        {/* Stage stepper */}
        <div className="mt-3 flex items-center gap-1.5">
          {VIDEO_STAGES.map((s, i) => {
            const done = i < stageIdx || video.stage === "completed";
            const cur = i === stageIdx && video.stage !== "completed";
            return (
              <div key={s} className="flex flex-1 items-center gap-1.5">
                <div
                  className={cx(
                    "flex h-7 flex-1 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium transition",
                    done && "bg-violet-100/80 text-violet-800",
                    cur && (working ? "shimmer bg-violet-50 text-violet-800 ring-1 ring-violet-300" : video.status === "needs_review" ? "bg-blue-50 text-blue-700 ring-1 ring-blue-300" : "bg-white text-ink ring-1 ring-line-2"),
                    !done && !cur && "text-ink-4",
                  )}
                >
                  <span
                    className={cx(
                      "flex size-4 shrink-0 items-center justify-center rounded-full text-[10px]",
                      done ? "bg-violet-600 text-white" : cur ? "bg-ink text-white" : "bg-ink/10 text-ink-3",
                    )}
                  >
                    {done ? <Check className="size-2.5" /> : i + 1}
                  </span>
                  <span className="truncate">{STAGE_LABEL[s]}</span>
                </div>
              </div>
            );
          })}
        </div>
        {working && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-violet-50/80 px-3 py-2 text-[13px] text-violet-800">
            <Sparkles className="size-3.5 animate-pulse" />
            <span className="flex-1 truncate">{video.job?.label ?? "Queued…"}</span>
            {video.job && video.job.progress > 0 && <span className="font-mono text-xs">{Math.round(video.job.progress * 100)}%</span>}
            <button className="text-xs font-medium underline-offset-2 hover:underline" onClick={() => setTab("log")}>
              Watch the agent
            </button>
          </div>
        )}
        {video.status === "error" && video.error && (
          <div className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">{video.error}</div>
        )}
        {video.status === "needs_review" && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-[13px] text-blue-800">
            <span className="size-2 rounded-full bg-ring-blue" />
            Storyboard and references are ready. Edit anything, ask the AI for changes, then approve to generate the videos.
          </div>
        )}
        {/* Tabs */}
        <div className="mt-3 -mb-3 flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cx(
                "flex items-center gap-1.5 border-b-2 px-3 pt-1 pb-2.5 text-[13px] font-medium transition",
                tab === t.id ? "border-violet-600 text-ink" : "border-transparent text-ink-3 hover:text-ink",
              )}
            >
              <t.icon className="size-3.5" />
              {t.label}
              {t.count != null && t.count > 0 && <span className="rounded-full bg-ink/[0.06] px-1.5 text-[11px] text-ink-3">{t.count}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div key={tab} className="min-h-0 flex-1 overflow-y-auto bg-[rgb(246_245_250/0.5)] px-6 py-5">
        {tab === "storyboard" && <StoryboardTab ctx={ctx} onWatch={() => setTab("log")} />}
        {tab === "references" && <ReferencesTab ctx={ctx} />}
        {tab === "hooks" && <HooksTab ctx={ctx} />}
        {tab === "final" && <FinalTab ctx={ctx} />}
        {tab === "log" && <LogTab videoId={videoId} jobs={data.jobs} />}
        {tab === "versions" && <VersionsTab videoId={videoId} current={sb} />}
      </div>

      {/* AI edit bar */}
      <form
        className="flex items-center gap-2 border-t border-line bg-white/70 px-6 py-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!aiText.trim()) return;
          setBusy("ai");
          try {
            await act("video.ai_edit", { instruction: aiText.trim() }, "Editing with AI…");
            setAiText("");
          } catch {
            /* toast shown */
          } finally {
            setBusy(null);
          }
        }}
      >
        <div className="relative flex-1">
          <Sparkles className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-violet-500" />
          <Input
            className="h-10 pl-9"
            placeholder="Edit with AI: “make the hook punchier”, “swap scene 3 to a kitchen”, “shorter, 20 seconds”…"
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
          />
        </div>
        <Button variant="ai" type="submit" loading={busy === "ai"} disabled={!aiText.trim()}>
          Edit with AI
        </Button>
      </form>

      <ApproveModal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        video={video}
        onApprove={async () => {
          const r = await post("approve", "approve");
          if (r) {
            setApproveOpen(false);
            push({ title: "Generating videos", body: "It moves through the board on its own. You'll get a notification when it's done.", tone: "success" });
          }
        }}
        busy={busy === "approve"}
      />
      {dialog}
    </div>
  );
}

function TitleInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  return (
    <input
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() && v !== value && onSave(v.trim())}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className="w-full rounded-lg bg-transparent font-serif text-[28px] leading-tight text-ink outline-none hover:bg-white/60 focus:bg-white focus:ring-2 focus:ring-violet-200"
      aria-label="Video title"
    />
  );
}

function ApproveModal({ open, onClose, video, onApprove, busy }: { open: boolean; onClose: () => void; video: VideoCard; onApprove: () => void; busy: boolean }) {
  const est = video.costEstimate;
  const scenes = video.storyboard?.scenes.length ?? 0;
  const variants = 1 + (video.storyboard?.hookVariants?.length ?? 0);
  return (
    <Modal
      open={open}
      onClose={onClose}
      width={520}
      title="Approve & generate"
      sub={`Renders ${scenes} scene${scenes === 1 ? "" : "s"}${variants > 1 ? ` and ${variants} hook versions` : ""}, then edits the final cut. This spends credits on your API keys.`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Not yet
          </Button>
          <Button variant="ai" icon={<Sparkles className="size-4" />} loading={busy} onClick={onApprove}>
            Generate{est && (est.totalUsd || est.totalCredits) ? ` · ${money(est.totalUsd, est.totalCredits)}` : ""}
          </Button>
        </>
      }
    >
      {est && est.lines.length ? (
        <div className="glass-inset overflow-hidden">
          <table className="w-full text-[13px]">
            <tbody>
              {est.lines.map((l, i) => (
                <tr key={i} className="border-b border-line/70 last:border-0">
                  <td className="px-3 py-2 text-ink-2">
                    {l.label}
                    <div className="text-[11px] text-ink-4">
                      {l.provider} · {l.model}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right text-ink-3">
                    {l.qty} {l.unit}
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-ink">{estimateText(l.usd, l.credits)}</td>
                </tr>
              ))}
              <tr className="bg-white/60">
                <td className="px-3 py-2 font-medium" colSpan={2}>
                  Estimated total
                </td>
                <td className="px-3 py-2 text-right font-mono font-medium">{estimateText(est.totalUsd, est.totalCredits, estimatePartial(est.lines))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-ink-3">No cost estimate yet. Your provider doesn&apos;t report prices, so actual spend is tracked as it renders.</p>
      )}
    </Modal>
  );
}
