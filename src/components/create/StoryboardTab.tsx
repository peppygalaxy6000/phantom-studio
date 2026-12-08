"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clapperboard,
  Film,
  ImageIcon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { Badge, Button, IconButton, Menu, Modal, Spinner, Textarea, cx } from "@/components/ui";
import { assetThumbUrl, assetUrl } from "@/lib/client";
import type { Scene } from "@/lib/types";
import type { DrawerCtx } from "./VideoDrawer";
import { AssetPicker } from "./AssetPicker";
import { newSceneId } from "./shared";

/** Textarea that grows with its content and commits on every change. */
export function AutoText({
  value,
  onChange,
  placeholder,
  className,
  mono,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  mono?: boolean;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = el.scrollHeight + 2 + "px";
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={cx(
        "w-full resize-none rounded-lg border border-transparent bg-transparent px-2 py-1 text-[13.5px] leading-relaxed text-ink outline-none transition placeholder:text-ink-4 hover:border-line hover:bg-white/70 focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100 disabled:opacity-60",
        mono && "font-mono text-[12px] text-ink-2",
        className,
      )}
    />
  );
}

export function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[104px_1fr] items-start gap-2">
      <div className="label-caps pt-1.5">{label}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function StoryboardTab({ ctx, onWatch }: { ctx: DrawerCtx; onWatch: () => void }) {
  const { sb, edit, video, locked } = ctx;
  const [showDirection, setShowDirection] = useState(false);
  if (!sb) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        {video.status === "working" || video.job ? (
          <>
            <div className="shimmer flex size-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
              <Clapperboard className="size-6" />
            </div>
            <div className="font-serif text-2xl">The agent is writing the script & storyboard</div>
            <p className="max-w-md text-sm text-ink-3">
              It reads your Brain and the {video.brief.format.replace(/[-_]/g, " ")} format, then makes the reference images. You&apos;ll get a notification and a blue
              ring on the card when it&apos;s ready. Feel free to close this.
            </p>
            <Button onClick={onWatch}>Watch the agent work</Button>
          </>
        ) : (
          <>
            <div className="font-serif text-2xl">No storyboard yet</div>
            <p className="max-w-md text-sm text-ink-3">The last run didn&apos;t produce one. Ask the agent to write it.</p>
            <Button variant="ai" icon={<Sparkles className="size-4" />} onClick={() => ctx.act("video.plan", {}, "Writing script & storyboard…").catch(() => {})}>
              Write storyboard
            </Button>
          </>
        )}
      </div>
    );
  }
  const total = sb.scenes.reduce((n, s) => n + (Number(s.durationSec) || 0), 0);
  return (
    <div className="flex flex-col gap-5">
      {locked && (
        <div className="rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          The agent is working on this video. Your edits are saved, but it may overwrite fields it is changing.
        </div>
      )}
      <div className="glass flex flex-col gap-3 p-4">
        <FieldRow label="Hook">
          <AutoText className="font-serif !text-[19px] !leading-snug" value={sb.hook} onChange={(v) => edit((s) => void (s.hook = v))} placeholder="The first line" />
        </FieldRow>
        <FieldRow label="Concept">
          <AutoText value={sb.concept} onChange={(v) => edit((s) => void (s.concept = v))} placeholder="One paragraph: the idea of this ad" />
        </FieldRow>
        <FieldRow label="Script">
          <AutoText value={sb.script} onChange={(v) => edit((s) => void (s.script = v))} placeholder="Full script" className="min-h-24" />
        </FieldRow>
        <button className="self-start pl-[112px] text-[12px] font-medium text-violet-700 hover:text-violet-900" onClick={() => setShowDirection((x) => !x)}>
          {showDirection ? "Hide" : "Show"} music, captions & edit direction
        </button>
        {showDirection && (
          <>
            <FieldRow label="Music">
              <AutoText value={sb.music} onChange={(v) => edit((s) => void (s.music = v))} placeholder="Music direction" />
            </FieldRow>
            <FieldRow label="Captions">
              <AutoText value={sb.captions} onChange={(v) => edit((s) => void (s.captions = v))} placeholder="Caption style" />
            </FieldRow>
            <FieldRow label="Edit notes">
              <AutoText value={sb.editNotes} onChange={(v) => edit((s) => void (s.editNotes = v))} placeholder="Cuts, pacing, transitions" />
            </FieldRow>
          </>
        )}
      </div>

      <div className="flex items-center justify-between">
        <div className="font-serif text-xl">
          {sb.scenes.length} scene{sb.scenes.length === 1 ? "" : "s"} <span className="text-ink-3">· {total.toFixed(total % 1 ? 1 : 0)}s</span>
        </div>
        <Button size="sm" icon={<Plus className="size-3.5" />} onClick={() => edit((s) => void s.scenes.push(blankScene(s.scenes.length)))}>
          Add scene
        </Button>
      </div>
      {sb.scenes.map((scene, i) => (
        <SceneCard key={scene.id} ctx={ctx} scene={scene} index={i} count={sb.scenes.length} />
      ))}
      <button
        onClick={() => edit((s) => void s.scenes.push(blankScene(s.scenes.length)))}
        className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line-2 py-4 text-sm text-ink-3 transition hover:border-violet-400 hover:bg-white/60 hover:text-violet-700"
      >
        <Plus className="size-4" /> Add scene
      </button>
    </div>
  );
}

function blankScene(index: number): Scene {
  return {
    id: newSceneId(),
    index,
    durationSec: 3,
    shot: "",
    dialogue: "",
    onScreenText: "",
    imagePrompt: "",
    videoPrompt: "",
    referenceIds: [],
    startFrameAssetId: null,
    clipAssetId: null,
    brollAssetId: null,
    status: "pending",
    qc: null,
  };
}

function SceneCard({ ctx, scene, index, count }: { ctx: DrawerCtx; scene: Scene; index: number; count: number }) {
  const { edit, act, sb } = ctx;
  const [showPrompts, setShowPrompts] = useState(false);
  const [rewrite, setRewrite] = useState(false);
  const [picker, setPicker] = useState<"broll" | "frame" | null>(null);
  const set = (fn: (s: Scene) => void) =>
    edit((s) => {
      const sc = s.scenes.find((x) => x.id === scene.id);
      if (sc) fn(sc);
    });
  const move = (d: -1 | 1) =>
    edit((s) => {
      const i = s.scenes.findIndex((x) => x.id === scene.id);
      const j = i + d;
      if (j < 0 || j >= s.scenes.length) return;
      [s.scenes[i], s.scenes[j]] = [s.scenes[j], s.scenes[i]];
    });
  const clipId = scene.clipAssetId ?? scene.brollAssetId;
  const refs = sb?.references.filter((r) => scene.referenceIds.includes(r.id)) ?? [];
  return (
    <div className="glass flex gap-4 p-4">
      {/* Media */}
      <div className="flex w-[168px] shrink-0 flex-col gap-2">
        <div className="relative aspect-[9/16] overflow-hidden rounded-xl bg-gradient-to-br from-violet-100 to-blue-50">
          {clipId ? (
            <video src={assetUrl(clipId)} poster={scene.startFrameAssetId ? assetThumbUrl(scene.startFrameAssetId) : undefined} controls playsInline className="size-full object-cover" />
          ) : scene.startFrameAssetId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetThumbUrl(scene.startFrameAssetId)} alt="" className="size-full object-cover" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1 text-[11px] text-violet-400">
              <ImageIcon className="size-6" strokeWidth={1.4} />
              No frame yet
            </div>
          )}
          {scene.status === "generating" && (
            <div className="shimmer absolute inset-0 flex items-center justify-center bg-white/30">
              <Spinner className="size-5" />
            </div>
          )}
          <span className="absolute top-1.5 left-1.5 rounded-md bg-white/90 px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink shadow-sm">{index + 1}</span>
          {scene.brollAssetId && !scene.clipAssetId && <Badge className="absolute bottom-1.5 left-1.5 !bg-white/90">B-roll</Badge>}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Button size="sm" className="!px-2 text-[12px]" icon={<ImageIcon className="size-3" />} onClick={() => act("video.regenerate", { target: { sceneId: scene.id, what: "image" } }, `Regenerating frame for scene ${index + 1}…`).catch(() => {})}>
            Frame
          </Button>
          <Button size="sm" className="!px-2 text-[12px]" icon={<Film className="size-3" />} onClick={() => act("video.regenerate", { target: { sceneId: scene.id, what: "clip" } }, `Regenerating clip for scene ${index + 1}…`).catch(() => {})}>
            Clip
          </Button>
        </div>
      </div>

      {/* Fields */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-ink/[0.04] px-2 py-1 text-xs text-ink-2">
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={scene.durationSec}
              onChange={(e) => set((s) => void (s.durationSec = Number(e.target.value) || 0))}
              className="w-10 bg-transparent text-right font-mono outline-none"
              aria-label="Duration in seconds"
            />
            s
          </div>
          <Badge tone={scene.status === "ready" ? "green" : scene.status === "failed" ? "red" : scene.status === "generating" ? "violet" : "neutral"}>{scene.status}</Badge>
          {scene.qc &&
            (scene.qc.pass ? (
              <Badge tone="green">
                <ShieldCheck className="size-3" /> QC passed
              </Badge>
            ) : (
              <Badge tone="amber">
                <ShieldAlert className="size-3" /> QC: {scene.qc.issues.length} issue{scene.qc.issues.length === 1 ? "" : "s"}
              </Badge>
            ))}
          {refs.map((r) => (
            <Badge key={r.id} tone="violet">
              {r.name}
            </Badge>
          ))}
          <div className="ml-auto flex items-center gap-0.5">
            <Button size="sm" variant="ghost" className="text-violet-700" icon={<Wand2 className="size-3.5" />} onClick={() => setRewrite(true)}>
              Rewrite with AI
            </Button>
            <IconButton label="Move up" disabled={index === 0} onClick={() => move(-1)}>
              <ArrowUp className="size-3.5" />
            </IconButton>
            <IconButton label="Move down" disabled={index === count - 1} onClick={() => move(1)}>
              <ArrowDown className="size-3.5" />
            </IconButton>
            <Menu
              trigger={
                <IconButton label="Scene actions">
                  <MoreHorizontal className="size-4" />
                </IconButton>
              }
              items={[
                { label: "Use b-roll from Library", icon: <Film className="size-3.5" />, onClick: () => setPicker("broll") },
                { label: "Use an image as start frame", icon: <ImageIcon className="size-3.5" />, onClick: () => setPicker("frame") },
                ...(scene.brollAssetId ? [{ label: "Remove b-roll", icon: <RefreshCw className="size-3.5" />, onClick: () => set((s) => void (s.brollAssetId = null)) }] : []),
                {
                  label: "Rewrite prompts with AI",
                  icon: <Sparkles className="size-3.5" />,
                  onClick: () => act("video.regenerate", { target: { sceneId: scene.id, what: "prompt" } }, `Rewriting prompts for scene ${index + 1}…`).catch(() => {}),
                },
                "sep",
                {
                  label: "Delete scene",
                  icon: <Trash2 className="size-3.5" />,
                  danger: true,
                  onClick: () => edit((s) => void (s.scenes = s.scenes.filter((x) => x.id !== scene.id))),
                },
              ]}
            />
          </div>
        </div>
        <FieldRow label="Shot">
          <AutoText value={scene.shot} onChange={(v) => set((s) => void (s.shot = v))} placeholder="What we see" />
        </FieldRow>
        <FieldRow label="Dialogue / VO">
          <AutoText value={scene.dialogue} onChange={(v) => set((s) => void (s.dialogue = v))} placeholder="Spoken line (empty if none)" className="font-serif !text-[15.5px]" />
        </FieldRow>
        <FieldRow label="On-screen text">
          <AutoText value={scene.onScreenText} onChange={(v) => set((s) => void (s.onScreenText = v))} placeholder="Text overlay" />
        </FieldRow>
        <button className="self-start pl-[112px] text-[12px] font-medium text-violet-700 hover:text-violet-900" onClick={() => setShowPrompts((x) => !x)}>
          {showPrompts ? "Hide" : "Show"} generation prompts
        </button>
        {showPrompts && (
          <>
            <FieldRow label="Image prompt">
              <AutoText mono value={scene.imagePrompt} onChange={(v) => set((s) => void (s.imagePrompt = v))} placeholder="Start frame prompt" />
            </FieldRow>
            <FieldRow label="Video prompt">
              <AutoText mono value={scene.videoPrompt} onChange={(v) => set((s) => void (s.videoPrompt = v))} placeholder="Motion prompt" />
            </FieldRow>
            {!!sb?.references.length && (
              <FieldRow label="Uses refs">
                <div className="flex flex-wrap gap-1.5 px-2 py-1">
                  {sb.references.map((r) => {
                    const on = scene.referenceIds.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        onClick={() => set((s) => void (s.referenceIds = on ? s.referenceIds.filter((x) => x !== r.id) : [...s.referenceIds, r.id]))}
                        className={cx("rounded-full border px-2.5 py-0.5 text-[12px] transition", on ? "border-violet-300 bg-violet-100 text-violet-800" : "border-line-2 bg-white text-ink-2 hover:border-violet-300")}
                      >
                        {r.name}
                      </button>
                    );
                  })}
                </div>
              </FieldRow>
            )}
          </>
        )}
        {scene.qc && !scene.qc.pass && (
          <ul className="ml-[112px] list-disc rounded-lg bg-amber-50 py-1.5 pr-3 pl-7 text-[12.5px] text-amber-800">
            {scene.qc.issues.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        )}
      </div>

      <InstructionModal
        open={rewrite}
        onClose={() => setRewrite(false)}
        title={`Rewrite scene ${index + 1} with AI`}
        placeholder="e.g. make it a close-up in the bathroom, more emotional line"
        onSubmit={(instruction) => act("video.ai_edit", { instruction, target: { sceneId: scene.id } }, `Rewriting scene ${index + 1}…`)}
      />
      <AssetPicker
        open={picker !== null}
        kind={picker === "broll" ? "video" : "image"}
        title={picker === "broll" ? "Choose b-roll for this scene" : "Choose a start frame"}
        onClose={() => setPicker(null)}
        onPick={([a]) =>
          a &&
          set((s) => {
            if (picker === "broll") s.brollAssetId = a.id;
            else s.startFrameAssetId = a.id;
          })
        }
      />
    </div>
  );
}

type InstructionProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  placeholder: string;
  onSubmit: (instruction: string) => Promise<void>;
  cta?: string;
};

/** Ask the agent for a change. Remounts on open so the text starts empty. */
export function InstructionModal(props: InstructionProps) {
  return props.open ? <InstructionForm {...props} /> : null;
}

function InstructionForm({ onClose, title, placeholder, onSubmit, cta = "Ask the agent" }: InstructionProps) {
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await onSubmit(v.trim());
      onClose();
    } catch {
      /* toast shown by caller */
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      width={520}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="ai" icon={<Sparkles className="size-4" />} loading={busy} disabled={!v.trim()} onClick={go}>
            {cta}
          </Button>
        </>
      }
    >
      <Textarea
        autoFocus
        rows={4}
        value={v}
        placeholder={placeholder}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && v.trim()) go();
        }}
      />
      <div className="mt-1.5 text-xs text-ink-3">⌘ + Enter to send</div>
    </Modal>
  );
}
