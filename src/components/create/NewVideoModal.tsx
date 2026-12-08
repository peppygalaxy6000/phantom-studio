"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Check, Clapperboard, ImagePlus, Layers, Link2, Plus, Sparkles, Upload, X } from "lucide-react";
import { Badge, Button, Field, Input, Modal, Segmented, Select, Spinner, Textarea, cx, useToast } from "@/components/ui";
import { api, assetThumbUrl, useStudio } from "@/lib/client";
import type { Asset, BrainItem, Format, VideoBrief } from "@/lib/types";
import { AssetPicker, uploadToLibrary } from "./AssetPicker";
import { CAP_LABEL, type CreateOptions, type PickItem } from "./shared";

export interface NewVideoPrefill {
  angleIds?: string[];
  hookIds?: string[];
  productId?: string;
  format?: string;
}

const ASPECTS = ["9:16", "4:5", "1:1", "16:9"];

interface NewVideoProps {
  open: boolean;
  onClose: () => void;
  formats: Format[];
  formatsLoading: boolean;
  options: CreateOptions | undefined;
  prefill: NewVideoPrefill | null;
  onCreated: (count: number) => void;
  onAddFormat: () => void;
}

/** Remounts on every open, so each new video starts from a clean (or prefilled) form. */
export function NewVideoModal(props: NewVideoProps) {
  return props.open ? <NewVideoForm {...props} /> : null;
}

function NewVideoForm({ onClose, formats, formatsLoading, options, prefill, onCreated, onAddFormat }: NewVideoProps) {
  const { brandId, brand } = useStudio();
  const { push } = useToast();
  const initialFormat = formats.find((f) => f.slug === prefill?.format);
  const [format, setFormatRaw] = useState(initialFormat?.slug ?? prefill?.format ?? "");
  const [productPick, setProductId] = useState(prefill?.productId ?? "");
  const [personaPick, setPersonaId] = useState("");
  const [angleIds, setAngleIds] = useState<string[]>(prefill?.angleIds ?? []);
  const [hookIds, setHookIds] = useState<string[]>(prefill?.hookIds ?? []);
  const [hookMode, setHookMode] = useState<"variants" | "separate">("variants");
  const [copies, setCopies] = useState(1);
  const [lengthSec, setLengthSec] = useState(initialFormat?.defaultLengthSec || 30);
  const [aspect, setAspect] = useState(initialFormat?.aspect || "9:16");
  const [language, setLanguage] = useState("English");
  const [autoQc, setAutoQc] = useState(true);
  const [qcRetry, setQcRetry] = useState(false);
  const [refUrl, setRefUrl] = useState("");
  const [refVideo, setRefVideo] = useState<Asset | null>(null);
  const [refImages, setRefImages] = useState<Asset[]>([]);
  const [notes, setNotes] = useState("");
  // "What's this video about?" + write-your-own angle / hook (saved to the Brain so they're reusable).
  const [about, setAbout] = useState("");
  const [newAngle, setNewAngle] = useState("");
  const [newHook, setNewHook] = useState("");
  const [extraAngles, setExtraAngles] = useState<PickItem[]>([]);
  const [extraHooks, setExtraHooks] = useState<PickItem[]>([]);
  const [adding, setAdding] = useState<"angle" | "hook" | null>(null);
  const [picker, setPicker] = useState<"image" | "video" | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  // With exactly one product/persona in the Brain, it's the default.
  const productId = productPick || (options?.products.length === 1 ? options.products[0].id : "");
  const personaId = personaPick || (options?.personas.length === 1 ? options.personas[0].id : "");
  const fmt = formats.find((f) => f.slug === format);
  const setFormat = (slug: string) => {
    setFormatRaw(slug);
    const f = formats.find((x) => x.slug === slug);
    if (f) {
      setLengthSec(f.defaultLengthSec || 30);
      if (f.aspect) setAspect(f.aspect);
    }
  };

  const missing = useMemo(() => {
    if (!fmt) return [];
    if (fmt.missing) return fmt.missing;
    const have = new Set(options?.capabilities ?? []);
    return fmt.needs.filter((c) => !have.has(c));
  }, [fmt, options]);

  const angles = useMemo(() => [...(options?.angles ?? []), ...extraAngles], [options, extraAngles]);
  const hooks = useMemo(() => [...(options?.hooks ?? []), ...extraHooks], [options, extraHooks]);

  /** Save a typed angle / hook to the Brain and select it for this video. */
  const addOwn = async (kind: "angle" | "hook") => {
    const text = (kind === "angle" ? newAngle : newHook).trim();
    if (!text || !brandId) return;
    setAdding(kind);
    try {
      const data: Record<string, unknown> = { status: "approved" };
      if (kind === "angle") Object.assign(data, { productId: productId || undefined, personaId: personaId || undefined });
      else if (angleIds.length === 1) data.angleId = angleIds[0];
      const item = await api<BrainItem>("/api/brain", {
        method: "POST",
        body: { brandId, section: kind, title: text, body: kind === "angle" ? text : "", data },
      });
      const pick: PickItem = { id: item.id, title: item.title, body: item.body, data: item.data };
      if (kind === "angle") {
        setExtraAngles((x) => [...x, pick]);
        setAngleIds((x) => [...x, item.id]);
        setNewAngle("");
      } else {
        setExtraHooks((x) => [...x, pick]);
        setHookIds((x) => [...x, item.id]);
        setNewHook("");
      }
    } catch (e) {
      push({ title: `Couldn't add the ${kind}`, body: (e as Error).message, tone: "error" });
    } finally {
      setAdding(null);
    }
  };
  // Hooks for the selected angles first, then the rest.
  const hookList = useMemo(() => {
    if (!angleIds.length) return hooks;
    const inAngle = (h: PickItem) => angleIds.includes(String((h.data as { angleId?: string }).angleId ?? ""));
    return [...hooks.filter(inAngle), ...hooks.filter((h) => !inAngle(h))];
  }, [hooks, angleIds]);

  // The list of videos this submit will create.
  const plan = useMemo(() => {
    const angleSet: (string | null)[] = angleIds.length ? angleIds : [null];
    const out: { title: string; brief: VideoBrief }[] = [];
    const fLabel = fmt?.label ?? "Video";
    const nameOf = (list: PickItem[], id: string | null) => list.find((x) => x.id === id)?.title ?? null;
    for (const angleId of angleSet) {
      const angleHooks = hookIds.filter((h) => {
        const a = (hooks.find((x) => x.id === h)?.data as { angleId?: string } | undefined)?.angleId;
        return !angleId || angleIds.length <= 1 || !a || a === angleId;
      });
      const hookGroups: string[][] = hookMode === "separate" && angleHooks.length > 1 ? angleHooks.map((h) => [h]) : [angleHooks];
      hookGroups.forEach((group, gi) => {
        for (let c = 0; c < copies; c++) {
          const base = nameOf(angles, angleId) ?? nameOf(options?.products ?? [], productId || null) ?? brand?.name ?? "New video";
          let title = `${fLabel} · ${base}`;
          if (hookGroups.length > 1) title += ` · Hook ${gi + 1}`;
          if (copies > 1) title += ` · Take ${c + 1}`;
          out.push({
            title,
            brief: {
              format,
              productId: productId || null,
              personaId: personaId || null,
              angleId,
              hookIds: group,
              lengthSec,
              aspect,
              referenceVideoUrl: refUrl.trim() || null,
              referenceAssetIds: [...(refVideo ? [refVideo.id] : []), ...refImages.map((a) => a.id)],
              notes: [about.trim() && `What this video is about: ${about.trim()}`, notes.trim()].filter(Boolean).join("\n\n"),
              language,
              autoQc,
              qcRetries: autoQc && qcRetry ? 1 : 0,
            },
          });
        }
      });
    }
    return out;
  }, [angleIds, hookIds, hookMode, copies, fmt, format, productId, personaId, lengthSec, aspect, refUrl, refVideo, refImages, notes, about, language, autoQc, qcRetry, angles, hooks, options, brand]);

  const submit = async () => {
    if (!brandId) return push({ title: "Create a brand first", tone: "error" });
    if (!format) return push({ title: "Pick a format", tone: "error" });
    setBusy(true);
    try {
      await api("/api/videos", { method: "POST", body: { brandId, videos: plan } });
      onCreated(plan.length);
      onClose();
    } catch (e) {
      push({ title: "Couldn't start the video", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  const uploadRefVideo = async (file: File) => {
    if (!brandId) return;
    setUploading(true);
    try {
      setRefVideo(await uploadToLibrary(brandId, file, { folder: "References" }));
    } catch (e) {
      push({ title: "Upload failed", body: (e as Error).message, tone: "error" });
    } finally {
      setUploading(false);
    }
  };

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const noBrain = options && !options.products.length && !options.angles.length && !options.personas.length;

  return (
    <>
      <Modal
        open
        onClose={onClose}
        width={860}
        title="New video"
        sub="Pick a format and what it's for. The agent writes the script and storyboard, then makes the references. You can close this and keep working."
        footer={
          <>
            <span className="mr-auto flex items-center gap-2 text-[13px] text-ink-3">
              {plan.length > 1 ? (
                <>
                  <Layers className="size-4 text-violet-600" />
                  Creates <b className="text-ink">{plan.length} videos</b> in one batch
                </>
              ) : (
                "Creates 1 video"
              )}
            </span>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="ai" icon={<Sparkles className="size-4" />} loading={busy} disabled={!format || plan.length > 50} onClick={submit}>
              {plan.length > 1 ? `Create ${plan.length} videos` : "Create video"}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          {/* Format */}
          <section>
            <div className="label-caps mb-2">Format</div>
            {formatsLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-ink-3">
                <Spinner /> Loading formats…
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {formats.map((f) => (
                  <button
                    key={f.slug}
                    onClick={() => setFormat(f.slug)}
                    className={cx(
                      "relative flex flex-col gap-1 rounded-2xl border p-3 text-left transition",
                      format === f.slug ? "border-violet-500 bg-violet-50/80 ring-4 ring-violet-200/60" : "border-line bg-white/70 hover:border-violet-300 hover:bg-white",
                    )}
                  >
                    <div className="flex items-center gap-2 pr-5 text-[14px] font-medium text-ink">
                      <Clapperboard className="size-4 shrink-0 text-violet-600" />
                      {f.label}
                    </div>
                    <div className="line-clamp-2 text-[12px] leading-snug text-ink-3">{f.oneLiner}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Badge>{f.defaultLengthSec}s</Badge>
                      {!f.builtin && <Badge tone="violet">Custom</Badge>}
                      {!!f.missing?.length && <Badge tone="amber">Needs keys</Badge>}
                    </div>
                    {format === f.slug && <Check className="absolute top-3 right-3 size-4 text-violet-600" />}
                  </button>
                ))}
                <button
                  onClick={onAddFormat}
                  className="flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line-2 bg-white/40 p-3 text-[13px] text-ink-3 transition hover:border-violet-400 hover:bg-violet-50/50 hover:text-violet-700"
                >
                  <Plus className="size-5" />
                  Add format
                  <span className="text-[11px] text-ink-4">Describe it or upload skill files</span>
                </button>
              </div>
            )}
            {fmt && missing.length > 0 && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-[13px] text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div className="flex-1">
                  {fmt.label} needs {missing.map((c) => CAP_LABEL[c]).join(", ")}. None of your API keys cover {missing.length > 1 ? "these" : "this"} yet. The
                  agent will write the storyboard, but rendering will stop until you add a key.
                </div>
                <Link href="/settings#providers" className="shrink-0 font-medium text-amber-900 underline underline-offset-2">
                  Add a key
                </Link>
              </div>
            )}
          </section>

          {/* What it's for */}
          <section className="flex flex-col gap-3">
            <div className="label-caps">What it&apos;s for</div>
            <Field label="What's this video about?" hint="In your own words: the story, the moment, the message. The agent builds the script around it.">
              <Textarea
                rows={2}
                placeholder="e.g. A mom who wakes at 3am every night tries everything, then finds the gummies and finally sleeps through…"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
              />
            </Field>
            {noBrain && (
              <div className="rounded-xl bg-violet-50/70 px-3 py-2.5 text-[13px] text-violet-800">
                Your Brain is empty, so the agent will only know what you write in the notes.{" "}
                <Link href="/brain" className="font-medium underline underline-offset-2">
                  Fill the Brain
                </Link>{" "}
                for much better scripts.
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Product">
                <Select value={productId} onChange={(e) => setProductId(e.target.value)}>
                  <option value="">{options?.products.length ? "Any / not specific" : "No products in Brain yet"}</option>
                  {options?.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Audience (persona)">
                <Select value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
                  <option value="">{options?.personas.length ? "Let the agent pick" : "No personas in Brain yet"}</option>
                  {options?.personas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[13px] font-medium text-ink-2">Angles</span>
                <span className="text-xs text-ink-3">{angleIds.length > 1 ? "One video per angle" : "Pick one, several for a batch, or none"}</span>
              </div>
              <Chips items={angles} selected={angleIds} onToggle={(id) => toggle(angleIds, setAngleIds, id)} empty="No angles yet. Write your own below, or generate them in Brain → Angles." />
              <OwnInput
                value={newAngle}
                onChange={setNewAngle}
                onAdd={() => addOwn("angle")}
                busy={adding === "angle"}
                placeholder="Write your own angle — the reason to buy, e.g. “It works without melatonin”"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[13px] font-medium text-ink-2">Hooks</span>
                {hookIds.length > 1 && (
                  <Segmented
                    value={hookMode}
                    onChange={setHookMode}
                    options={[
                      { value: "variants", label: "Variations in one video" },
                      { value: "separate", label: "One video per hook" },
                    ]}
                  />
                )}
              </div>
              <Chips
                items={hookList}
                selected={hookIds}
                onToggle={(id) => toggle(hookIds, setHookIds, id)}
                empty="No hooks yet. Write your own below, or let the agent write them."
                serif
              />
              <OwnInput
                value={newHook}
                onChange={setNewHook}
                onAdd={() => addOwn("hook")}
                busy={adding === "hook"}
                placeholder="Write your own hook — the first line, e.g. “If melatonin gives you a hangover…”"
              />
            </div>
          </section>

          {/* Settings */}
          <section className="grid grid-cols-4 gap-3">
            <Field label="Length" hint={fmt ? `Format default ${fmt.defaultLengthSec}s` : undefined}>
              <div className="relative">
                <Input type="number" min={5} max={180} value={lengthSec} onChange={(e) => setLengthSec(Math.max(5, Math.min(180, Number(e.target.value) || 0)))} />
                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-ink-4">sec</span>
              </div>
            </Field>
            <Field label="Aspect">
              <Select value={aspect} onChange={(e) => setAspect(e.target.value)}>
                {ASPECTS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </Select>
            </Field>
            <Field label="Language">
              <Input value={language} onChange={(e) => setLanguage(e.target.value)} />
            </Field>
            <Field label="Takes" hint="Different versions of each">
              <Input type="number" min={1} max={10} value={copies} onChange={(e) => setCopies(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} />
            </Field>
          </section>

          {/* References */}
          <section className="flex flex-col gap-3">
            <div className="label-caps">References (optional)</div>
            <Field label="Video reference" hint="An ad to model the structure, pacing or style on: paste a link (TikTok, Instagram, YouTube, Ad Library) or upload a file.">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" />
                  <Input className="pl-9" placeholder="https://…" value={refUrl} onChange={(e) => setRefUrl(e.target.value)} />
                </div>
                <label className="inline-flex h-9.5 cursor-pointer items-center gap-2 rounded-xl border border-line-2 bg-white/80 px-3.5 text-sm font-medium text-ink shadow-sm transition hover:border-violet-300 hover:bg-white">
                  {uploading ? <Spinner /> : <Upload className="size-4" />}
                  Upload
                  <input type="file" accept="video/*" hidden onChange={(e) => e.target.files?.[0] && uploadRefVideo(e.target.files[0])} />
                </label>
                <Button onClick={() => setPicker("video")}>From Library</Button>
              </div>
            </Field>
            {refVideo && (
              <div className="flex items-center gap-3 rounded-xl border border-line bg-white/70 p-2 pr-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={assetThumbUrl(refVideo.id)} alt="" className="size-12 rounded-lg object-cover" />
                <span className="flex-1 truncate text-sm">{refVideo.name}</span>
                <button className="text-ink-3 hover:text-ink" onClick={() => setRefVideo(null)} aria-label="Remove video reference">
                  <X className="size-4" />
                </button>
              </div>
            )}
            <div>
              <div className="mb-1.5 text-[13px] font-medium text-ink-2">Image references</div>
              <div className="flex flex-wrap gap-2">
                {refImages.map((a) => (
                  <div key={a.id} className="group relative size-20 overflow-hidden rounded-xl border border-line bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={assetThumbUrl(a.id)} alt={a.name} className="size-full object-cover" />
                    <button
                      onClick={() => setRefImages((r) => r.filter((x) => x.id !== a.id))}
                      className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-white/90 text-ink opacity-0 shadow transition group-hover:opacity-100"
                      aria-label="Remove"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => setPicker("image")}
                  className="flex size-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-2 bg-white/50 text-[11px] text-ink-3 transition hover:border-violet-400 hover:text-violet-700"
                >
                  <ImagePlus className="size-5" />
                  Add
                </button>
              </div>
              <div className="mt-1.5 text-xs text-ink-3">Actors, product shots, a look you want. Uploads are saved to the Library.</div>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <Field label="Notes for the agent">
              <Textarea
                rows={3}
                placeholder="Anything specific: an offer, a line to include, a setting, things to avoid…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Field>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white/60 px-3 py-2.5">
              <input type="checkbox" checked={autoQc} onChange={(e) => setAutoQc(e.target.checked)} className="mt-0.5 size-4 accent-violet-600" />
              <span>
                <span className="text-sm font-medium text-ink">Automatic quality check</span>
                <span className="block text-xs text-ink-3">
                  After rendering, the agent checks each clip against the script (speech, lip sync, product, garbled text) and flags problems on the scene. Nothing is re-rendered without you.
                </span>
              </span>
            </label>
            {autoQc && (
              <label className="-mt-1 ml-7 flex cursor-pointer items-start gap-3 text-[13px]">
                <input type="checkbox" checked={qcRetry} onChange={(e) => setQcRetry(e.target.checked)} className="mt-0.5 size-4 accent-violet-600" />
                <span className="text-ink-2">
                  Re-render failed scenes automatically, once
                  <span className="block text-xs text-ink-3">Spends credits again on every failed clip (a video clip can cost a few dollars).</span>
                </span>
              </label>
            )}
          </section>
        </div>
      </Modal>
      <AssetPicker
        open={picker !== null}
        kind={picker ?? "image"}
        multiple={picker === "image"}
        onClose={() => setPicker(null)}
        onPick={(a) => (picker === "video" ? setRefVideo(a[0] ?? null) : setRefImages((r) => [...r, ...a.filter((x) => !r.some((y) => y.id === x.id))]))}
      />
    </>
  );
}

function Chips({
  items,
  selected,
  onToggle,
  empty,
  serif,
}: {
  items: PickItem[];
  selected: string[];
  onToggle: (id: string) => void;
  empty: string;
  serif?: boolean;
}) {
  if (!items.length) return <div className="rounded-xl bg-ink/[0.03] px-3 py-2.5 text-[13px] text-ink-3">{empty}</div>;
  return (
    <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
      {items.map((it) => {
        const on = selected.includes(it.id);
        return (
          <button
            key={it.id}
            onClick={() => onToggle(it.id)}
            title={it.body}
            className={cx(
              "max-w-full truncate rounded-full border px-3 py-1 text-[13px] transition",
              serif && "italic",
              on ? "border-violet-300 bg-violet-100 text-violet-800" : "border-line bg-white/70 text-ink-2 hover:border-violet-200 hover:text-ink",
            )}
          >
            {on && <Check className="mr-1 -ml-0.5 inline size-3" />}
            {it.title}
          </button>
        );
      })}
    </div>
  );
}

export function AddFormatModal(props: { open: boolean; onClose: () => void }) {
  return props.open ? <AddFormatForm onClose={props.onClose} /> : null;
}

function AddFormatForm({ onClose }: { onClose: () => void }) {
  const { push } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  // multipart → a SKILL.md is installed right away; text / other docs → the agent writes the format (job).
  const submit = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("description", [name.trim() && `Format name: ${name.trim()}`, description.trim()].filter(Boolean).join("\n\n"));
      for (const f of files) {
        fd.append("file", f, f.name);
        fd.append(`path:${f.name}`, (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name);
      }
      const r = await api<{ job?: unknown; label?: string }>("/api/formats", { method: "POST", body: fd });
      push(
        r.job
          ? { title: "Building your format", body: "The agent is turning this into a format skill. It appears in the list when it's ready.", tone: "success" }
          : { title: "Format added", body: `${r.label ?? "Your format"} is ready to use.`, tone: "success" },
      );
      onClose();
    } catch (e) {
      push({ title: "Couldn't add the format", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      width={600}
      title="Add a format"
      sub="Describe an ad format, or upload skill files (SKILL.md, docs, scripts, example breakdowns). The agent turns it into a format you can pick."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="ai" icon={<Sparkles className="size-4" />} loading={busy} disabled={!description.trim() && !files.length} onClick={submit}>
            Build format
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Name (optional)">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Street interview" />
        </Field>
        <Field label="Describe the format" hint="Structure, pacing, shot types, hook style, captions, what makes it work. Paste an example script if you have one.">
          <Textarea
            rows={7}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="A host stops people on the street and asks one question about the problem. 3–4 quick answers, then the host reveals the product…"
          />
        </Field>
        <div>
          <div className="mb-1.5 text-[13px] font-medium text-ink-2">Skill files</div>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-line-2 bg-white/50 px-4 py-5 text-center text-sm text-ink-3 transition hover:border-violet-300 hover:bg-white/70">
            <Upload className="size-5" />
            Choose skill files: a SKILL.md (installs instantly) or .md / .txt notes
            <input type="file" multiple hidden accept=".md,.markdown,.txt" onChange={(e) => setFiles((f) => [...f, ...Array.from(e.target.files ?? [])])} />
          </label>
          {files.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {files.map((f, i) => (
                <Badge key={i} tone="violet" className="!py-1">
                  {f.name}
                  <button onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`}>
                    <X className="size-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

/** One-line "write your own" input under a chip list; Enter or the button adds it. */
function OwnInput({ value, onChange, onAdd, busy, placeholder }: { value: string; onChange: (v: string) => void; onAdd: () => void; busy: boolean; placeholder: string }) {
  return (
    <div className="mt-2 flex gap-2">
      <Input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onAdd();
          }
        }}
      />
      <Button size="md" icon={<Plus className="size-3.5" />} onClick={onAdd} loading={busy} disabled={!value.trim()}>
        Add
      </Button>
    </div>
  );
}
