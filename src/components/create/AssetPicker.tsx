"use client";
import { useState } from "react";
import { Check, Search } from "lucide-react";
import { Button, Dropzone, Input, Modal, Spinner, cx, useToast } from "@/components/ui";
import { api, assetThumbUrl, useApi, useStudio } from "@/lib/client";
import type { Asset } from "@/lib/types";

/** Upload a file to the brand's Library (POST /api/upload, multipart file + brandId). */
export async function uploadToLibrary(brandId: string, file: File, extra: Record<string, string> = {}): Promise<Asset> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("brandId", brandId);
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  const r = await api<Asset[] | Asset | { asset: Asset } | { assets: Asset[] }>("/api/upload", { method: "POST", body: fd });
  if (Array.isArray(r)) return r[0];
  if ("id" in r) return r;
  if ("asset" in r) return r.asset;
  return r.assets[0];
}

/** Pick one or more Library assets (images or videos) or upload new ones. */
export function AssetPicker({
  open,
  onClose,
  kind,
  multiple = false,
  onPick,
  title,
  source,
}: {
  open: boolean;
  onClose: () => void;
  kind: "image" | "video";
  multiple?: boolean;
  onPick: (assets: Asset[]) => void;
  title?: string;
  source?: Asset["source"];
}) {
  const { brandId } = useStudio();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Asset[]>([]);
  const [uploading, setUploading] = useState(false);
  const { push } = useToast();
  const { data, reload } = useApi<{ images: Asset[]; videos: Asset[] }>(open && brandId ? `/api/videos/options?brandId=${brandId}` : null, [
    "asset.created",
    "asset.updated",
  ]);
  const all = (kind === "image" ? data?.images : data?.videos) ?? [];
  const list = all.filter(
    (a) =>
      (!source || a.source === source) &&
      (!q || `${a.name} ${a.tags.join(" ")} ${a.description} ${a.folder}`.toLowerCase().includes(q.toLowerCase())),
  );
  const toggle = (a: Asset) =>
    multiple ? setSel((s) => (s.some((x) => x.id === a.id) ? s.filter((x) => x.id !== a.id) : [...s, a])) : setSel([a]);
  const done = (assets: Asset[]) => {
    onPick(assets);
    setSel([]);
    onClose();
  };
  const upload = async (files: File[]) => {
    if (!brandId) return;
    setUploading(true);
    try {
      const up: Asset[] = [];
      for (const f of files) up.push(await uploadToLibrary(brandId, f));
      await reload();
      if (!multiple) done(up.slice(0, 1));
      else setSel((s) => [...s, ...up]);
    } catch (e) {
      push({ title: "Upload failed", body: (e as Error).message, tone: "error" });
    } finally {
      setUploading(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      width={820}
      title={title ?? (kind === "image" ? "Choose images" : "Choose a video")}
      sub="From this brand's Library, or upload new files (they're saved to the Library)."
      footer={
        <>
          <span className="mr-auto text-[13px] text-ink-3">{sel.length ? `${sel.length} selected` : ""}</span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!sel.length} onClick={() => done(sel)}>
            Use {sel.length > 1 ? `${sel.length} files` : "selected"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" />
            <Input className="pl-9" placeholder="Search by name, tag or description" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
        <Dropzone onFiles={upload} accept={kind === "image" ? "image/*" : "video/*"} multiple={multiple} className="py-4">
          {uploading ? (
            <span className="flex items-center gap-2">
              <Spinner /> Uploading…
            </span>
          ) : (
            <>Drop {kind === "image" ? "images" : "a video"} here or click to upload</>
          )}
        </Dropzone>
        {list.length === 0 ? (
          <div className="py-8 text-center text-sm text-ink-3">{all.length ? "Nothing matches that search." : `No ${kind}s in the Library yet.`}</div>
        ) : (
          <div className="grid grid-cols-4 gap-3">
            {list.map((a) => {
              const on = sel.some((x) => x.id === a.id);
              return (
                <button
                  key={a.id}
                  onClick={() => toggle(a)}
                  onDoubleClick={() => done([a])}
                  className={cx(
                    "group relative overflow-hidden rounded-2xl border bg-white text-left transition",
                    on ? "border-violet-500 ring-4 ring-violet-200" : "border-line hover:border-violet-300",
                  )}
                >
                  <div className="aspect-[4/5] bg-ink/5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={assetThumbUrl(a.id)} alt="" className="size-full object-cover" loading="lazy" />
                  </div>
                  <div className="truncate px-2 py-1.5 text-xs text-ink-2">{a.name}</div>
                  {on && (
                    <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-violet-600 text-white">
                      <Check className="size-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
