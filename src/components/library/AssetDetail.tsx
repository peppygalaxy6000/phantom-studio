"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Clapperboard, Download, ExternalLink, Sparkles, Trash2, X, Plus } from "lucide-react";
import { Badge, Button, Drawer, Field, IconButton, Input, Select, Textarea, useToast } from "@/components/ui";
import { api, assetUrl, useApi } from "@/lib/client";
import type { Asset, ID } from "@/lib/types";
import { formatBytes, formatDuration, KindIcon, SOURCE_LABEL, SOURCE_TONE } from "./shared";

type AssetWithVideo = Asset & { video: { id: ID; title: string; stage: string } | null };

export function AssetDetail({
  assetId,
  folders,
  onClose,
  onDelete,
  tagging,
}: {
  assetId: ID | null;
  folders: string[];
  onClose: () => void;
  onDelete: (a: Asset) => void;
  tagging: boolean;
}) {
  const { data: asset, reload } = useApi<AssetWithVideo>(assetId ? `/api/assets/${assetId}` : null, ["asset.updated"]);
  const [draft, setDraft] = useState<{ name: string; folder: string; tags: string[]; description: string } | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [newFolder, setNewFolder] = useState(false);
  const [saving, setSaving] = useState(false);
  const { push } = useToast();
  const router = useRouter();

  const [synced, setSynced] = useState<AssetWithVideo | undefined>(undefined);
  if (asset !== synced) {
    setSynced(asset);
    if (asset) setDraft({ name: asset.name, folder: asset.folder, tags: asset.tags, description: asset.description });
  }

  if (!assetId) return null;
  const dirty =
    !!asset &&
    !!draft &&
    (draft.name !== asset.name || draft.folder !== asset.folder || draft.description !== asset.description || draft.tags.join("|") !== asset.tags.join("|"));

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await api(`/api/assets/${assetId}`, { method: "PATCH", body: draft });
      await reload();
      push({ title: "Saved", tone: "success" });
    } catch (e) {
      push({ title: "Couldn't save", body: (e as Error).message, tone: "error" });
    } finally {
      setSaving(false);
    }
  };
  const retag = async () => {
    try {
      await api(`/api/assets/${assetId}/retag`, { method: "POST" });
      push({ title: "Re-tagging with AI", body: "Tags, description and folder will update in a moment." });
    } catch (e) {
      push({ title: "Couldn't start tagging", body: (e as Error).message, tone: "error" });
    }
  };
  const addTag = () => {
    const t = tagInput.trim();
    if (t && draft && !draft.tags.includes(t)) setDraft({ ...draft, tags: [...draft.tags, t] });
    setTagInput("");
  };

  return (
    <Drawer open={!!assetId} onClose={onClose} width={1020}>
      {!asset || !draft ? (
        <div className="flex flex-1 items-center justify-center text-sm text-ink-3">Loading…</div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <KindIcon kind={asset.kind} className="size-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-serif text-[22px] leading-tight">{asset.name}</div>
              <div className="flex items-center gap-2 text-xs text-ink-3">
                <Badge tone={SOURCE_TONE[asset.source]}>{SOURCE_LABEL[asset.source]}</Badge>
                {asset.folder && <span>{asset.folder}</span>}
                {tagging && <span className="text-violet-700">Tagging with AI…</span>}
              </div>
            </div>
            <IconButton label="Close" onClick={onClose}>
              <X className="size-4" />
            </IconButton>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[1.15fr_1fr] md:overflow-hidden">
            <div className="flex min-h-[320px] items-center justify-center bg-[radial-gradient(circle_at_50%_30%,rgb(238_234_251),rgb(246_245_250))] p-6">
              <Preview asset={asset} />
            </div>
            <div className="flex flex-col gap-4 overflow-y-auto p-5">
              <div className="flex flex-wrap gap-2">
                <Button variant="ai" size="sm" icon={<Sparkles className="size-3.5" />} onClick={retag} loading={tagging}>
                  Re-tag with AI
                </Button>
                <Button size="sm" icon={<Clapperboard className="size-3.5" />} onClick={() => router.push(`/create?new=1&ref=${asset.id}`)}>
                  Use in new video
                </Button>
                <a href={assetUrl(asset.id) + "?download=1"}>
                  <Button size="sm" icon={<Download className="size-3.5" />}>
                    Download
                  </Button>
                </a>
                <Button size="sm" variant="danger" icon={<Trash2 className="size-3.5" />} onClick={() => onDelete(asset)}>
                  Delete
                </Button>
              </div>

              {asset.video && (
                <Link
                  href={`/create?video=${asset.video.id}`}
                  className="glass-inset flex items-center gap-2 px-3 py-2.5 text-sm text-ink-2 transition hover:border-violet-300 hover:bg-violet-50"
                >
                  <Clapperboard className="size-4 text-violet-600" />
                  From video <span className="font-medium text-ink">{asset.video.title}</span>
                  <ExternalLink className="ml-auto size-3.5 text-ink-4" />
                </Link>
              )}

              <Field label="Name">
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>

              <Field label="Folder">
                {newFolder ? (
                  <div className="flex gap-2">
                    <Input
                      autoFocus
                      placeholder="B-roll/Kitchen"
                      value={draft.folder}
                      onChange={(e) => setDraft({ ...draft, folder: e.target.value })}
                    />
                    <Button size="sm" variant="ghost" onClick={() => setNewFolder(false)}>
                      Pick
                    </Button>
                  </div>
                ) : (
                  <Select
                    value={draft.folder}
                    onChange={(e) => (e.target.value === "__new" ? setNewFolder(true) : setDraft({ ...draft, folder: e.target.value }))}
                  >
                    <option value="">No folder</option>
                    {Array.from(new Set([...folders, draft.folder].filter(Boolean))).map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                    <option value="__new">+ New folder…</option>
                  </Select>
                )}
              </Field>

              <Field label="Tags">
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line-2 bg-white/80 p-1.5">
                  {draft.tags.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 rounded-lg bg-violet-100 py-0.5 pr-1 pl-2 text-xs text-violet-800">
                      {t}
                      <button
                        className="rounded p-0.5 hover:bg-violet-200"
                        onClick={() => setDraft({ ...draft, tags: draft.tags.filter((x) => x !== t) })}
                        aria-label={`Remove ${t}`}
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-ink-4"
                    placeholder="Add tag…"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    onBlur={addTag}
                  />
                  {tagInput && (
                    <IconButton label="Add tag" className="!size-6" onClick={addTag}>
                      <Plus className="size-3.5" />
                    </IconButton>
                  )}
                </div>
              </Field>

              <Field label="Description" hint="The agent searches this when it reuses b-roll and references.">
                <Textarea rows={4} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </Field>

              <div className="flex justify-end gap-2">
                {dirty && (
                  <Button variant="ghost" size="sm" onClick={() => setDraft({ name: asset.name, folder: asset.folder, tags: asset.tags, description: asset.description })}>
                    Discard
                  </Button>
                )}
                <Button variant="primary" size="sm" disabled={!dirty} loading={saving} onClick={save}>
                  Save changes
                </Button>
              </div>

              <div className="glass-inset grid grid-cols-2 gap-x-4 gap-y-2 p-3.5 text-[13px]">
                <Meta k="Type" v={asset.mime || asset.kind} />
                <Meta k="Size" v={formatBytes(asset.bytes)} />
                {asset.durationSec != null && <Meta k="Duration" v={formatDuration(asset.durationSec) ?? "—"} />}
                {asset.width && <Meta k="Dimensions" v={`${asset.width}×${asset.height}`} />}
                <Meta k="Added" v={new Date(asset.createdAt).toLocaleString()} />
                {asset.sourceUrl && (
                  <div className="col-span-2">
                    <div className="label-caps">Source</div>
                    <a href={asset.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-violet-700 hover:underline">
                      {asset.sourceUrl}
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="label-caps">{k}</div>
      <div className="truncate text-ink-2">{v}</div>
    </div>
  );
}

function Preview({ asset }: { asset: Asset }) {
  const src = assetUrl(asset.id);
  if (asset.kind === "video")
    return <video src={src} controls autoPlay playsInline className="max-h-[70vh] max-w-full rounded-2xl shadow-[var(--shadow-glass-lg)]" />;
  if (asset.kind === "image")
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={asset.name} className="max-h-[70vh] max-w-full rounded-2xl object-contain shadow-[var(--shadow-glass-lg)]" />;
  if (asset.kind === "audio")
    return (
      <div className="glass w-full max-w-md p-6">
        <div className="mb-4 flex h-16 items-end gap-1">
          {Array.from({ length: 40 }).map((_, i) => (
            <span key={i} className="flex-1 rounded-full bg-violet-300" style={{ height: `${15 + ((i * 53) % 85)}%` }} />
          ))}
        </div>
        <audio src={src} controls className="w-full" />
      </div>
    );
  if (asset.mime === "application/pdf" || asset.mime.startsWith("text/"))
    return <iframe src={src} className="h-[70vh] w-full rounded-2xl border border-line bg-white" title={asset.name} />;
  return (
    <div className="flex flex-col items-center gap-3 text-ink-3">
      <KindIcon kind={asset.kind} className="size-14 text-violet-400" />
      <a href={src + "?download=1"} className="text-sm text-violet-700 hover:underline">
        Download to open
      </a>
    </div>
  );
}
