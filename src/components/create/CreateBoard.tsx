"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Clapperboard, Coins, KanbanSquare, Plus, Rows3, Search, Sparkles } from "lucide-react";
import { Button, EmptyState, Input, Segmented, Select, Spinner, cx, useConfirm, useToast } from "@/components/ui";
import { api, useApi, useStudio } from "@/lib/client";
import { STAGE_LABEL, VIDEO_STAGES, type Format } from "@/lib/types";
import { asFormats, money, type CreateOptions, type VideoCard } from "./shared";
import { VideoCardView, type CardActions } from "./VideoCardView";
import { VideoTable } from "./VideoTable";
import { AddFormatModal, NewVideoModal, type NewVideoPrefill } from "./NewVideoModal";
import { VideoDrawer } from "./VideoDrawer";
import { InstructionModal } from "./StoryboardTab";

type StatusFilter = "all" | "attention" | "working" | "done" | "error";

const STAGE_HINT: Record<string, string> = {
  storyboard: "Script and scenes being written",
  references: "Characters, product, sets",
  generating: "Clips rendering",
  editing: "Cuts, captions, music, QC",
  completed: "Ready to download or publish",
};

export function CreateBoard() {
  const { brandId, brand } = useStudio();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { push } = useToast();
  const { confirm, dialog } = useConfirm();

  const list = useApi<{ videos: VideoCard[]; totals: { usd: number; credits: number } }>(brandId ? `/api/videos?brandId=${brandId}` : null, [
    "video.updated",
    "job.updated",
    "cost.added",
  ]);
  const fmts = useApi<unknown>("/api/formats", []);
  const formats: Format[] = useMemo(() => asFormats(fmts.data), [fmts.data]);
  const options = useApi<CreateOptions>(brandId ? `/api/videos/options?brandId=${brandId}` : null, ["brain.updated", "asset.created"]);

  const [q, setQ] = useState("");
  const [formatF, setFormatF] = useState("");
  const [statusF, setStatusF] = useState<StatusFilter>("all");
  const [newOpen, setNewOpen] = useState(false);
  const [prefill, setPrefill] = useState<NewVideoPrefill | null>(null);
  const [addFormat, setAddFormat] = useState(false);
  const [hookFor, setHookFor] = useState<VideoCard | null>(null);

  // URL: ?video=<id> opens a video, ?new=1&angle=&hooks=&product=&format= opens the popup prefilled.
  const openId = params.get("video");
  const setParam = useCallback(
    (k: string, v: string | null) => {
      const p = new URLSearchParams(params.toString());
      if (v) p.set(k, v);
      else p.delete(k);
      router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
    },
    [params, pathname, router],
  );
  const view: "board" | "table" = params.get("view") === "table" ? "table" : "board";
  // Brain links here with ?new=1&angle=a,b&hooks=x,y&product=&format= to open the popup prefilled.
  const urlNew = params.get("new") === "1";
  const urlPrefill = useMemo<NewVideoPrefill | null>(() => {
    if (!urlNew) return null;
    const split = (k: string) => (params.get(k) ?? "").split(",").filter(Boolean);
    return { angleIds: split("angle"), hookIds: split("hooks"), productId: params.get("product") ?? undefined, format: params.get("format") ?? undefined };
  }, [urlNew, params]);
  const closeNew = () => {
    setNewOpen(false);
    if (urlNew) {
      const p = new URLSearchParams(params.toString());
      for (const k of ["new", "angle", "hooks", "product", "format"]) p.delete(k);
      router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
    }
  };

  // ⌘N / "n" opens a new video when not typing.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "n" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setPrefill(null);
        setNewOpen(true);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const videos = list.data?.videos ?? [];
  const filtered = videos.filter((v) => {
    if (formatF && v.brief.format !== formatF) return false;
    if (statusF === "attention" && !v.attention && v.status !== "needs_review") return false;
    if (statusF === "working" && !(v.status === "working" || v.job)) return false;
    if (statusF === "done" && v.status !== "done") return false;
    if (statusF === "error" && v.status !== "error") return false;
    if (q) {
      const hay = `${v.title} ${v.storyboard?.hook ?? ""} ${v.storyboard?.concept ?? ""}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });
  const counts = {
    attention: videos.filter((v) => v.attention || v.status === "needs_review").length,
    working: videos.filter((v) => v.status === "working" || v.job).length,
    error: videos.filter((v) => v.status === "error").length,
  };

  const run = async (fn: () => Promise<unknown>, fail: string, ok?: string) => {
    try {
      await fn();
      if (ok) push({ title: ok, tone: "success" });
      list.reload();
    } catch (e) {
      push({ title: fail, body: (e as Error).message, tone: "error" });
    }
  };
  const actions: CardActions = {
    open: (v) => setParam("video", v.id),
    duplicate: (v) => run(() => api(`/api/videos/${v.id}/duplicate`, { method: "POST" }), "Couldn't duplicate", "Duplicated"),
    hookVariations: (v) => setHookFor(v),
    retry: (v) => run(() => api(`/api/videos/${v.id}/retry`, { method: "POST" }), "Couldn't retry", "Retrying"),
    remove: async (v) => {
      if (!(await confirm(`Delete “${v.title}”?`, "The card and its history are removed. Finished files stay in the Library."))) return;
      run(() => api(`/api/videos/${v.id}`, { method: "DELETE" }), "Couldn't delete");
    },
  };

  if (!brandId)
    return (
      <EmptyState
        icon={<Clapperboard className="size-5" />}
        title="Create a brand to start"
        body="Each brand has its own Brain, board and Library. Use the brand menu at the top left."
      />
    );

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="font-serif text-[40px] leading-none tracking-tight">
            Create <span className="text-gradient">ads</span>
          </h1>
          <p className="mt-1.5 text-sm text-ink-3">
            Every video for {brand?.name}, moving through the line on its own. Start as many as you like.
          </p>
        </div>
        <div className="glass flex items-center gap-4 !rounded-2xl px-4 py-2.5">
          <Stat label="Videos" value={String(videos.length)} />
          <Sep />
          <Stat label="In progress" value={String(counts.working)} accent={counts.working > 0} />
          <Sep />
          <Stat label="Needs you" value={String(counts.attention)} blue={counts.attention > 0} />
          <Sep />
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
              <Coins className="size-3.5" />
            </span>
            <Stat label="Total spend" value={money(list.data?.totals.usd, list.data?.totals.credits)} />
          </div>
        </div>
        <Button
          variant="ai"
          size="lg"
          icon={<Plus className="size-4" />}
          onClick={() => {
            setPrefill(null);
            setNewOpen(true);
          }}
        >
          New video
        </Button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" />
          <Input className="pl-9" placeholder="Search videos" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="!w-48" value={formatF} onChange={(e) => setFormatF(e.target.value)} aria-label="Filter by format">
          <option value="">All formats</option>
          {formats.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.label}
            </option>
          ))}
        </Select>
        <Segmented<StatusFilter>
          value={statusF}
          onChange={setStatusF}
          options={[
            { value: "all", label: "All" },
            { value: "attention", label: <Dot n={counts.attention} tone="blue" label="Needs you" /> },
            { value: "working", label: <Dot n={counts.working} tone="violet" label="Working" /> },
            { value: "done", label: "Done" },
            { value: "error", label: <Dot n={counts.error} tone="red" label="Errors" /> },
          ]}
        />
        <div className="ml-auto">
          <Segmented
            value={view}
            onChange={(v) => setParam("view", v === "table" ? "table" : null)}
            options={[
              {
                value: "board",
                label: (
                  <span className="flex items-center gap-1.5">
                    <KanbanSquare className="size-3.5" /> Board
                  </span>
                ),
              },
              {
                value: "table",
                label: (
                  <span className="flex items-center gap-1.5">
                    <Rows3 className="size-3.5" /> Table
                  </span>
                ),
              },
            ]}
          />
        </div>
      </div>

      {/* Content */}
      {list.loading && !list.data ? (
        <div className="flex justify-center py-24">
          <Spinner className="size-6" />
        </div>
      ) : videos.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="size-5" />}
          title="Your first video starts here"
          body={
            <>
              Pick a format and an angle. The agent writes the script, builds the storyboard and references, then waits for your OK before spending credits on video.{" "}
              {!options.data?.products.length && (
                <>
                  Tip: <Link href="/brain" className="text-violet-700 underline underline-offset-2">fill the Brain</Link> first for much better scripts.
                </>
              )}
            </>
          }
          action={
            <Button variant="ai" icon={<Plus className="size-4" />} onClick={() => setNewOpen(true)}>
              New video
            </Button>
          }
        />
      ) : view === "table" ? (
        filtered.length ? (
          <VideoTable list={filtered} formats={formats} onOpen={actions.open} />
        ) : (
          <NoMatch />
        )
      ) : (
        <div className="grid grid-cols-5 gap-3">
          {VIDEO_STAGES.map((stage) => {
            const col = filtered.filter((v) => v.stage === stage);
            return (
              <div key={stage} className="flex min-w-0 flex-col rounded-[22px] border border-white/70 bg-white/35 p-2 backdrop-blur-sm">
                <div className="flex items-center gap-2 px-2 pt-1.5 pb-2.5">
                  <span className={cx("size-2 rounded-full", stage === "completed" ? "bg-ok" : col.some((v) => v.status === "working" || v.job) ? "animate-pulse bg-violet-500" : "bg-ink-4")} />
                  <span className="text-[13px] font-semibold text-ink">{STAGE_LABEL[stage]}</span>
                  <span className="rounded-full bg-ink/[0.06] px-1.5 text-[11px] font-medium text-ink-3">{col.length}</span>
                </div>
                <div className="-mt-1.5 px-2 pb-2 text-[11.5px] text-ink-4">{STAGE_HINT[stage]}</div>
                <div className="flex min-h-[200px] flex-col gap-2.5">
                  {col.map((v) => (
                    <VideoCardView key={v.id} v={v} formats={formats} actions={actions} />
                  ))}
                  {stage === "storyboard" && (
                    <button
                      onClick={() => {
                        setPrefill(null);
                        setNewOpen(true);
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-[18px] border border-dashed border-line-2 py-3.5 text-[13px] text-ink-3 transition hover:border-violet-400 hover:bg-white/60 hover:text-violet-700"
                    >
                      <Plus className="size-3.5" /> New video
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <NewVideoModal
        open={newOpen || urlNew}
        onClose={closeNew}
        formats={formats}
        formatsLoading={fmts.loading}
        options={options.data}
        prefill={urlPrefill ?? prefill}
        onAddFormat={() => setAddFormat(true)}
        onCreated={(n) => {
          push({
            title: n > 1 ? `${n} videos started` : "Video started",
            body: "The agent is writing the storyboard. You'll get a notification when it's ready to review.",
            tone: "success",
          });
          list.reload();
        }}
      />
      <AddFormatModal
        open={addFormat}
        onClose={() => {
          setAddFormat(false);
          fmts.reload();
        }}
      />
      <VideoDrawer videoId={openId} onClose={() => setParam("video", null)} formats={formats} options={options.data} onDuplicated={(v) => setParam("video", v.id)} />
      <InstructionModal
        open={!!hookFor}
        onClose={() => setHookFor(null)}
        title="Make hook variations"
        cta="Write hooks"
        placeholder="e.g. 3 variations: a question, a bold claim and a callout"
        onSubmit={async (instruction) => {
          if (!hookFor) return;
          try {
            await api(`/api/videos/${hookFor.id}/actions`, {
              method: "POST",
              body: {
                kind: "video.ai_edit",
                payload: { instruction: `Add hook variations to storyboard.hookVariants: ${instruction}`, target: { field: "hookVariants" } },
                label: "Writing hook variations…",
              },
            });
            push({ title: "Writing hook variations", tone: "success" });
          } catch (e) {
            push({ title: "Couldn't start that", body: (e as Error).message, tone: "error" });
            throw e;
          }
        }}
      />
      {dialog}
    </div>
  );
}

function Stat({ label, value, accent, blue }: { label: string; value: string; accent?: boolean; blue?: boolean }) {
  return (
    <div className="leading-tight">
      <div className="text-[11px] text-ink-3">{label}</div>
      <div className={cx("text-[15px] font-semibold tabular-nums", accent ? "text-violet-700" : blue ? "text-blue-600" : "text-ink")}>{value}</div>
    </div>
  );
}
const Sep = () => <span className="h-7 w-px bg-line" />;
function Dot({ n, tone, label }: { n: number; tone: "blue" | "violet" | "red"; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      {label}
      {n > 0 && (
        <span className={cx("rounded-full px-1.5 text-[10.5px] text-white", tone === "blue" ? "bg-ring-blue" : tone === "violet" ? "bg-violet-600" : "bg-bad")}>{n}</span>
      )}
    </span>
  );
}
function NoMatch() {
  return <div className="rounded-2xl border border-dashed border-line-2 py-16 text-center text-sm text-ink-3">No videos match these filters.</div>;
}
