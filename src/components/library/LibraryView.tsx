"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Folder,
  FolderOpen,
  FolderPlus,
  Link2,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  Upload,
  Library as LibraryIcon,
  ChevronRight,
  UploadCloud,
} from "lucide-react";
import { Button, cx, EmptyState, Field, IconButton, Input, Menu, Modal, Select, useConfirm, useToast } from "@/components/ui";
import { api, useApi, useStudio } from "@/lib/client";
import type { Asset, Job } from "@/lib/types";
import { LIBRARY_FILTERS, matchesFilter, type LibraryFilter } from "./filter";
import { AssetCard } from "./AssetCard";
import { AssetDetail } from "./AssetDetail";
import { uploadFiles, type LibraryData } from "./shared";

const ACCEPT = "video/*,image/*,audio/*,.pdf,.txt,.md,.csv,.json,.doc,.docx";

export function LibraryView() {
  const { brand, brandId } = useStudio();
  const router = useRouter();
  const search = useSearchParams();
  const { push } = useToast();
  const { confirm, dialog } = useConfirm();

  const { data, reload, loading } = useApi<LibraryData>(brandId ? `/api/assets?brandId=${brandId}` : null, ["asset.created", "asset.updated"]);
  const jobsApi = useApi<Job[] | { jobs: Job[] }>(brandId ? `/api/jobs?brandId=${brandId}&status=queued,running` : null, ["job.updated"]);
  const tagging = useMemo(() => {
    const raw = jobsApi.data;
    const list: Job[] = Array.isArray(raw) ? raw : (raw?.jobs ?? []);
    return new Set(
      list
        .filter((j) => (j.kind === "library.tag" || j.kind === "library.import_url") && (j.status === "queued" || j.status === "running"))
        .map((j) => String(j.payload?.assetId ?? "")),
    );
  }, [jobsApi.data]);
  const importing = useMemo(() => {
    const raw = jobsApi.data;
    const list: Job[] = Array.isArray(raw) ? raw : (raw?.jobs ?? []);
    return list.filter((j) => j.kind === "library.import_url");
  }, [jobsApi.data]);

  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [folder, setFolder] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(() => search.get("asset"));
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [moveAsset, setMoveAsset] = useState<Asset | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [folderModal, setFolderModal] = useState<{ mode: "create" | "rename"; folder?: string } | null>(null);
  const [dropFolder, setDropFolder] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Deep links: ?asset=<id> opens the detail, ?upload=1 opens the file picker.
  useEffect(() => {
    if (search.get("upload") === "1") {
      setTimeout(() => fileInput.current?.click(), 300);
      router.replace("/library");
    }
  }, [search, router]);

  const assets = useMemo(() => data?.assets ?? [], [data]);
  const folders = useMemo(() => data?.folders ?? [], [data]);
  const counts = useMemo(() => Object.fromEntries(LIBRARY_FILTERS.map((f) => [f.value, assets.filter((a) => matchesFilter(a, f.value)).length])), [assets]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return assets.filter(
      (a) =>
        matchesFilter(a, filter) &&
        (folder === null || a.folder === folder || a.folder.startsWith(folder + "/")) &&
        (!needle || a.name.toLowerCase().includes(needle) || a.description.toLowerCase().includes(needle) || a.tags.some((t) => t.toLowerCase().includes(needle))),
    );
  }, [assets, filter, folder, q]);

  const doUpload = useCallback(
    async (files: File[]) => {
      if (!brandId || !files.length) return;
      setUploading((n) => n + files.length);
      try {
        const category = filter === "products" ? "product" : filter === "broll" ? "broll" : undefined;
        const created = await uploadFiles(brandId, files, { folder: folder ?? undefined, category });
        push({ title: `Uploaded ${created.length} file${created.length === 1 ? "" : "s"}`, body: "The agent is tagging and filing them now.", tone: "success" });
        reload();
      } catch (e) {
        push({ title: "Upload failed", body: (e as Error).message, tone: "error" });
      } finally {
        setUploading((n) => Math.max(0, n - files.length));
      }
    },
    [brandId, filter, folder, push, reload],
  );

  const moveTo = async (asset: Asset, to: string) => {
    try {
      await api(`/api/assets/${asset.id}`, { method: "PATCH", body: { folder: to } });
      push({ title: to ? `Moved to ${to}` : "Moved out of folders", tone: "success" });
      reload();
    } catch (e) {
      push({ title: "Couldn't move", body: (e as Error).message, tone: "error" });
    }
  };
  const retag = async (a: Asset) => {
    try {
      await api(`/api/assets/${a.id}/retag`, { method: "POST" });
      push({ title: "Re-tagging with AI", body: a.name });
      jobsApi.reload();
    } catch (e) {
      push({ title: "Couldn't start tagging", body: (e as Error).message, tone: "error" });
    }
  };
  const remove = async (a: Asset) => {
    if (!(await confirm(`Delete "${a.name}"?`, "The file is removed from your computer too."))) return;
    try {
      await api(`/api/assets/${a.id}`, { method: "DELETE" });
      if (openId === a.id) setOpenId(null);
      push({ title: "Deleted", body: a.name });
      reload();
    } catch (e) {
      push({ title: "Couldn't delete", body: (e as Error).message, tone: "error" });
    }
  };
  const folderOp = async (op: "create" | "rename" | "delete", f: string, to?: string) => {
    try {
      await api("/api/assets/folders", { method: "POST", body: { brandId, op, folder: f, to } });
      if (op === "delete" && folder && (folder === f || folder.startsWith(f + "/"))) setFolder(null);
      if (op === "rename" && folder && (folder === f || folder.startsWith(f + "/"))) setFolder(to + folder.slice(f.length));
      reload();
    } catch (e) {
      push({ title: "Couldn't update folder", body: (e as Error).message, tone: "error" });
    }
  };

  if (!brand)
    return (
      <EmptyState
        icon={<LibraryIcon className="size-5" />}
        title="Create a brand first"
        body="Each brand has its own Library. Use the brand menu at the top left to add one."
      />
    );

  return (
    <div
      className="relative"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setDragOver(false);
        doUpload(Array.from(e.dataTransfer.files));
      }}
    >
      {dialog}
      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept={ACCEPT}
        onChange={(e) => {
          doUpload(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[40px] leading-none tracking-tight">Library</h1>
          <p className="mt-2 text-sm text-ink-3">
            Everything for <span className="font-medium text-ink-2">{brand.name}</span>: uploads, finished videos and reusable b-roll the agent files for you.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" />
            <Input className="w-64 pl-9" placeholder="Search library…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button icon={<Link2 className="size-4" />} onClick={() => setImportOpen(true)}>
            Import link
          </Button>
          <Button variant="primary" icon={<Upload className="size-4" />} loading={uploading > 0} onClick={() => fileInput.current?.click()}>
            {uploading > 0 ? `Uploading ${uploading}…` : "Upload"}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[240px_1fr]">
        {/* Sidebar */}
        <aside className="glass h-fit p-2 lg:sticky lg:top-24">
          <div className="flex flex-col gap-0.5">
            {LIBRARY_FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => {
                  setFilter(f.value);
                  setFolder(null);
                }}
                className={cx(
                  "flex h-9 items-center justify-between rounded-xl px-3 text-sm transition",
                  filter === f.value && folder === null ? "bg-white font-medium text-ink shadow-sm" : "text-ink-2 hover:bg-white/60",
                )}
              >
                {f.label}
                <span className="font-mono text-[11px] text-ink-4">{counts[f.value] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line px-3 pt-3 pb-1">
            <span className="label-caps">Folders</span>
            <IconButton label="New folder" className="!size-7" onClick={() => setFolderModal({ mode: "create" })}>
              <FolderPlus className="size-4" />
            </IconButton>
          </div>
          <div className="flex flex-col gap-0.5">
            {folders.length === 0 && <p className="px-3 py-2 text-xs text-ink-4">The agent creates b-roll folders as it tags clips. You can add your own too.</p>}
            {folders.map((f) => {
              const depth = f.split("/").length - 1;
              const name = f.split("/").pop();
              const active = folder === f;
              return (
                <div
                  key={f}
                  onDragOver={(e) => {
                    if (e.dataTransfer.types.includes("application/x-phantom-asset")) {
                      e.preventDefault();
                      setDropFolder(f);
                    }
                  }}
                  onDragLeave={() => setDropFolder((d) => (d === f ? null : d))}
                  onDrop={(e) => {
                    const id = e.dataTransfer.getData("application/x-phantom-asset");
                    setDropFolder(null);
                    if (!id) return;
                    e.preventDefault();
                    e.stopPropagation();
                    const a = assets.find((x) => x.id === id);
                    if (a && a.folder !== f) moveTo(a, f);
                  }}
                  className={cx(
                    "group flex h-8 items-center gap-1.5 rounded-xl pr-1 text-sm transition",
                    active ? "bg-violet-100 font-medium text-violet-900" : "text-ink-2 hover:bg-white/60",
                    dropFolder === f && "ring-2 ring-violet-400",
                  )}
                  style={{ paddingLeft: 10 + depth * 14 }}
                >
                  <button
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                    onClick={() => {
                      setFolder(f);
                      setFilter("all");
                    }}
                  >
                    {depth > 0 && <ChevronRight className="size-3 shrink-0 text-ink-4" />}
                    {active ? <FolderOpen className="size-4 shrink-0 text-violet-600" /> : <Folder className="size-4 shrink-0 text-ink-4" />}
                    <span className="truncate">{name}</span>
                  </button>
                  <div className="opacity-0 group-hover:opacity-100">
                    <Menu
                      trigger={
                        <IconButton label="Folder actions" className="!size-6">
                          <MoreHorizontal className="size-3.5" />
                        </IconButton>
                      }
                      items={[
                        { label: "New subfolder", icon: <FolderPlus className="size-3.5" />, onClick: () => setFolderModal({ mode: "create", folder: f }) },
                        { label: "Rename", icon: <Pencil className="size-3.5" />, onClick: () => setFolderModal({ mode: "rename", folder: f }) },
                        "sep",
                        {
                          label: "Delete folder",
                          icon: <Trash2 className="size-3.5" />,
                          danger: true,
                          onClick: async () => {
                            if (await confirm(`Delete folder "${f}"?`, "Files inside move up one level. Nothing is deleted from your computer."))
                              folderOp("delete", f);
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Grid */}
        <section className="min-w-0">
          {(folder || importing.length > 0) && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              {folder && (
                <div className="flex items-center gap-1 text-ink-3">
                  <button className="hover:text-ink" onClick={() => setFolder(null)}>
                    All files
                  </button>
                  {folder.split("/").map((part, i, arr) => (
                    <span key={i} className="flex items-center gap-1">
                      <ChevronRight className="size-3.5" />
                      <button className={cx(i === arr.length - 1 ? "font-medium text-ink" : "hover:text-ink")} onClick={() => setFolder(arr.slice(0, i + 1).join("/"))}>
                        {part}
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {importing.map((j) => (
                <span key={j.id} className="shimmer flex items-center gap-1.5 rounded-full border border-violet-200 bg-white/80 px-3 py-1 text-xs text-violet-800">
                  <Link2 className="size-3" /> {j.label || "Importing link…"}
                </span>
              ))}
            </div>
          )}

          {loading && !data ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="glass shimmer aspect-[4/5.6] !rounded-[18px]" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <EmptyState
              icon={<UploadCloud className="size-5" />}
              title={
                q
                  ? "Nothing matches"
                  : filter === "final"
                    ? "No finished videos yet"
                    : folder
                      ? "This folder is empty"
                      : filter !== "all"
                        ? `No ${LIBRARY_FILTERS.find((f) => f.value === filter)?.label.toLowerCase()} yet`
                        : "Your library is empty"
              }
              body={
                q
                  ? "Try another word. Search covers names, tags and the agent's descriptions."
                  : filter === "final"
                    ? "Every video you finish in Create lands here automatically."
                    : "Drop videos, product photos, logos, audio or docs anywhere on this page. The agent tags them and files b-roll for reuse."
              }
              action={
                !q && filter !== "final" ? (
                  <div className="flex gap-2">
                    <Button variant="primary" icon={<Upload className="size-4" />} onClick={() => fileInput.current?.click()}>
                      Upload files
                    </Button>
                    <Button icon={<Link2 className="size-4" />} onClick={() => setImportOpen(true)}>
                      Import from link
                    </Button>
                  </div>
                ) : filter === "final" ? (
                  <Button variant="primary" onClick={() => router.push("/create?new=1")}>
                    Create a video
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3">
              {shown.map((a) => (
                <AssetCard
                  key={a.id}
                  asset={a}
                  tagging={tagging.has(a.id)}
                  onOpen={() => setOpenId(a.id)}
                  onMove={() => setMoveAsset(a)}
                  onRetag={() => retag(a)}
                  onDelete={() => remove(a)}
                  onUse={() => router.push(`/create?new=1&ref=${a.id}`)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {dragOver && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-violet-200/30 backdrop-blur-[2px]">
          <div className="glass-strong animate-scale-in flex flex-col items-center gap-3 px-12 py-10">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-b from-violet-500 to-violet-700 text-white shadow-lg">
              <UploadCloud className="size-7" />
            </div>
            <div className="font-serif text-3xl">Drop to upload</div>
            <div className="text-sm text-ink-3">{folder ? `Into ${folder}` : `Into ${brand.name}'s library`}</div>
          </div>
        </div>
      )}

      <AssetDetail assetId={openId} folders={folders} tagging={!!openId && tagging.has(openId)} onClose={() => setOpenId(null)} onDelete={remove} />

      <MoveModal asset={moveAsset} folders={folders} onClose={() => setMoveAsset(null)} onMove={(to) => moveAsset && moveTo(moveAsset, to).then(() => setMoveAsset(null))} />
      <ImportModal open={importOpen} brandId={brandId!} folder={folder} onClose={() => setImportOpen(false)} onDone={() => jobsApi.reload()} />
      <FolderModal
        state={folderModal}
        onClose={() => setFolderModal(null)}
        onSubmit={async (name) => {
          if (!folderModal) return;
          if (folderModal.mode === "create") await folderOp("create", folderModal.folder ? `${folderModal.folder}/${name}` : name);
          else if (folderModal.folder) {
            const parent = folderModal.folder.includes("/") ? folderModal.folder.slice(0, folderModal.folder.lastIndexOf("/")) : "";
            await folderOp("rename", folderModal.folder, parent ? `${parent}/${name}` : name);
          }
          setFolderModal(null);
        }}
      />
    </div>
  );
}

function MoveModal({ asset, folders, onClose, onMove }: { asset: Asset | null; folders: string[]; onClose: () => void; onMove: (to: string) => void }) {
  const [to, setTo] = useState("");
  const [custom, setCustom] = useState("");
  const [synced, setSynced] = useState<Asset | null>(null);
  if (asset !== synced) {
    setSynced(asset);
    if (asset) {
      setTo(asset.folder);
      setCustom("");
    }
  }
  return (
    <Modal
      open={!!asset}
      onClose={onClose}
      title="Move to folder"
      sub={asset?.name}
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => onMove(custom.trim() || to)}>
            Move
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Folder">
          <Select value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="">No folder (root)</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Or a new folder" hint='Use "/" for subfolders, e.g. B-roll/Kitchen.'>
          <Input placeholder="B-roll/Outdoors" value={custom} onChange={(e) => setCustom(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function ImportModal({ open, brandId, folder, onClose, onDone }: { open: boolean; brandId: string; folder: string | null; onClose: () => void; onDone: () => void }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { push } = useToast();
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/assets/import", { method: "POST", body: { brandId, url, folder: folder ?? "" } });
      push({ title: "Importing", body: "The agent is downloading it. It'll appear in your Library when it's done." });
      setUrl("");
      onDone();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import from link"
      sub="A video or image URL, or a post from Instagram, TikTok, YouTube or the Meta Ad Library."
      width={520}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={!url.trim()} onClick={submit}>
            Import
          </Button>
        </>
      }
    >
      <Field label="Link" hint={err ? <span className="text-bad">{err}</span> : folder ? `Saves into ${folder}.` : undefined}>
        <Input autoFocus placeholder="https://www.instagram.com/reel/…" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && url.trim() && submit()} />
      </Field>
    </Modal>
  );
}

function FolderModal({
  state,
  onClose,
  onSubmit,
}: {
  state: { mode: "create" | "rename"; folder?: string } | null;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [synced, setSynced] = useState<typeof state>(null);
  if (state !== synced) {
    setSynced(state);
    if (state) setName(state.mode === "rename" ? (state.folder?.split("/").pop() ?? "") : "");
  }
  const go = async () => {
    if (!name.trim()) return;
    setBusy(true);
    await onSubmit(name.trim().replace(/\//g, "-"));
    setBusy(false);
  };
  return (
    <Modal
      open={!!state}
      onClose={onClose}
      title={state?.mode === "rename" ? "Rename folder" : state?.folder ? `New folder in ${state.folder}` : "New folder"}
      width={420}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={!name.trim()} onClick={go}>
            {state?.mode === "rename" ? "Rename" : "Create"}
          </Button>
        </>
      }
    >
      <Field label="Name">
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="Kitchen" />
      </Field>
    </Modal>
  );
}
