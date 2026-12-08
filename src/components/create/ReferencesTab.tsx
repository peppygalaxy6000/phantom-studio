"use client";
import { useState } from "react";
import { FolderOpen, ImageIcon, Plus, RefreshCw, Trash2, Upload, Wand2 } from "lucide-react";
import { Badge, Button, IconButton, Select, Spinner, cx, useToast } from "@/components/ui";
import { assetThumbUrl, assetUrl, useStudio } from "@/lib/client";
import type { Reference } from "@/lib/types";
import type { DrawerCtx } from "./VideoDrawer";
import { AssetPicker, uploadToLibrary } from "./AssetPicker";
import { AutoText, InstructionModal } from "./StoryboardTab";

const KINDS: Reference["kind"][] = ["character", "product", "set", "style", "other"];

export function ReferencesTab({ ctx }: { ctx: DrawerCtx }) {
  const { sb, edit } = ctx;
  if (!sb) return <div className="py-16 text-center text-sm text-ink-3">References are made right after the storyboard.</div>;
  const add = () =>
    edit((s) =>
      void s.references.push({
        id: "ref_" + Math.random().toString(36).slice(2, 10),
        kind: "character",
        name: "New reference",
        prompt: "",
        assetId: null,
        status: "pending",
      }),
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between">
        <div>
          <div className="font-serif text-xl">References</div>
          <p className="text-sm text-ink-3">The characters, product shots and sets every scene is built from. Keeping these consistent keeps the ad consistent.</p>
        </div>
        <Button size="sm" icon={<Plus className="size-3.5" />} onClick={add}>
          Add reference
        </Button>
      </div>
      {sb.references.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-2 py-12 text-center text-sm text-ink-3">No references yet.</div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {sb.references.map((r) => (
            <RefCard key={r.id} ctx={ctx} r={r} />
          ))}
        </div>
      )}
    </div>
  );
}

function RefCard({ ctx, r }: { ctx: DrawerCtx; r: Reference }) {
  const { edit, act, sb } = ctx;
  const { brandId } = useStudio();
  const { push } = useToast();
  const [picker, setPicker] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (fn: (x: Reference) => void) =>
    edit((s) => {
      const x = s.references.find((y) => y.id === r.id);
      if (x) fn(x);
    });
  const usedIn = sb?.scenes.filter((s) => s.referenceIds.includes(r.id)).map((s) => s.index + 1) ?? [];
  const upload = async (f: File) => {
    if (!brandId) return;
    setUploading(true);
    try {
      const a = await uploadToLibrary(brandId, f, { folder: "References" });
      set((x) => {
        x.assetId = a.id;
        x.status = "ready";
      });
    } catch (e) {
      push({ title: "Upload failed", body: (e as Error).message, tone: "error" });
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="glass flex flex-col overflow-hidden">
      <div className="group relative aspect-square bg-gradient-to-br from-violet-100 to-blue-50">
        {r.assetId ? (
          <a href={assetUrl(r.assetId)} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={assetThumbUrl(r.assetId)} alt={r.name} className="size-full object-cover" />
          </a>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 text-[12px] text-violet-400">
            <ImageIcon className="size-7" strokeWidth={1.4} />
            Not generated yet
          </div>
        )}
        {(r.status === "generating" || uploading) && (
          <div className="shimmer absolute inset-0 flex items-center justify-center bg-white/30">
            <Spinner className="size-5" />
          </div>
        )}
        <Badge className="absolute top-2 left-2 !bg-white/90 capitalize">{r.kind}</Badge>
        {r.status === "failed" && (
          <Badge tone="red" className="absolute top-2 right-2">
            Failed
          </Badge>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <input
          value={r.name}
          onChange={(e) => set((x) => void (x.name = e.target.value))}
          className="rounded-md bg-transparent px-1 text-[14px] font-medium text-ink outline-none hover:bg-white/70 focus:bg-white focus:ring-2 focus:ring-violet-200"
          aria-label="Reference name"
        />
        <div className="flex items-center gap-2 px-1">
          <Select value={r.kind} onChange={(e) => set((x) => void (x.kind = e.target.value as Reference["kind"]))} className="!h-7 !w-auto !rounded-lg !px-2 !pr-6 text-xs">
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
          <span className="text-[11px] text-ink-3">{usedIn.length ? `Scenes ${usedIn.join(", ")}` : "Not used in a scene"}</span>
        </div>
        <AutoText mono value={r.prompt} onChange={(v) => set((x) => void (x.prompt = v))} placeholder="Prompt for this reference" className="mt-1" />
        <div className="mt-auto flex items-center gap-1 pt-2">
          <Button
            size="sm"
            variant="ai"
            className="!px-2.5"
            icon={<RefreshCw className="size-3" />}
            onClick={() => act("video.regenerate", { target: { referenceId: r.id } }, `Regenerating ${r.name}…`).catch(() => {})}
          >
            Regenerate
          </Button>
          <IconButton label="Edit with AI" onClick={() => setAiOpen(true)}>
            <Wand2 className="size-3.5" />
          </IconButton>
          <IconButton label="Pick from Library" onClick={() => setPicker(true)}>
            <FolderOpen className="size-3.5" />
          </IconButton>
          <label className={cx("inline-flex size-8 cursor-pointer items-center justify-center rounded-[10px] text-ink-3 transition hover:bg-ink/5 hover:text-ink")} title="Upload image">
            <Upload className="size-3.5" />
            <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
          <IconButton
            label="Delete reference"
            className="ml-auto hover:!text-bad"
            onClick={() =>
              edit((s) => {
                s.references = s.references.filter((x) => x.id !== r.id);
                s.scenes.forEach((sc) => (sc.referenceIds = sc.referenceIds.filter((x) => x !== r.id)));
              })
            }
          >
            <Trash2 className="size-3.5" />
          </IconButton>
        </div>
      </div>
      <AssetPicker
        open={picker}
        kind="image"
        title={`Use a Library image for “${r.name}”`}
        onClose={() => setPicker(false)}
        onPick={([a]) =>
          a &&
          set((x) => {
            x.assetId = a.id;
            x.status = "ready";
          })
        }
      />
      <InstructionModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        title={`Change “${r.name}” with AI`}
        placeholder="e.g. older, curly hair, wearing a grey hoodie; keep the face"
        onSubmit={(instruction) => act("video.ai_edit", { instruction, target: { referenceId: r.id } }, `Editing ${r.name}…`)}
      />
    </div>
  );
}
