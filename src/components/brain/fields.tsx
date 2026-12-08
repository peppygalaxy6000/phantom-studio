"use client";
import { useRef, useState } from "react";
import { ImagePlus, X, Loader2 } from "lucide-react";
import { cx, Input, Select, Textarea, Field, Modal, Button, useToast } from "@/components/ui";
import { api, assetThumbUrl, useApi } from "@/lib/client";
import type { Asset, BrainItem, ID } from "@/lib/types";
import type { FieldDef } from "./sections";

export function ChipInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const parts = raw
      .split(/\n|;/)
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !value.includes(s));
    if (parts.length) onChange([...value, ...parts]);
    setDraft("");
  };
  return (
    <div className="flex min-h-9.5 flex-wrap items-center gap-1.5 rounded-xl border border-line-2 bg-white/80 px-2 py-1.5 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-200/50">
      {value.map((c, i) => (
        <span key={c + i} className="inline-flex items-center gap-1 rounded-lg bg-violet-50 py-0.5 pr-1 pl-2 text-[13px] text-violet-800">
          {c}
          <button type="button" aria-label={`Remove ${c}`} className="rounded p-0.5 text-violet-400 hover:bg-violet-100 hover:text-violet-800" onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === ",") && draft.trim()) {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft.trim() && add(draft)}
        onPaste={(e) => {
          const t = e.clipboardData.getData("text");
          if (/\n/.test(t)) {
            e.preventDefault();
            add(t);
          }
        }}
        placeholder={value.length ? "" : placeholder}
        className="min-w-28 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-ink-4"
      />
    </div>
  );
}

/** Upload or pick brand images; stores asset ids. */
export function ImagesField({ brandId, value, onChange, folder = "Products" }: { brandId: ID; value: ID[]; onChange: (v: ID[]) => void; folder?: string }) {
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { push } = useToast();
  const upload = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("brandId", brandId);
      fd.set("folder", folder);
      files.forEach((f) => fd.append("files", f));
      const out = await api<Asset[]>("/api/brain/upload", { method: "POST", body: fd });
      onChange([...value, ...out.map((a) => a.id)]);
    } catch (e) {
      push({ title: "Upload failed", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      {value.map((id) => (
        <div key={id} className="group relative size-16 overflow-hidden rounded-xl border border-line bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={assetThumbUrl(id)} alt="" className="size-full object-cover" />
          <button
            type="button"
            aria-label="Remove image"
            onClick={() => onChange(value.filter((x) => x !== id))}
            className="absolute top-1 right-1 hidden rounded-md bg-white/90 p-0.5 text-ink-2 shadow group-hover:block"
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex size-16 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-line-2 bg-white/50 text-[11px] text-ink-3 transition hover:border-violet-400 hover:text-violet-700"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
        Upload
      </button>
      <button
        type="button"
        onClick={() => setPicking(true)}
        className="flex h-16 items-center rounded-xl border border-dashed border-line-2 bg-white/50 px-3 text-[11px] text-ink-3 transition hover:border-violet-400 hover:text-violet-700"
      >
        From library
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          upload(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {picking && <ImagePicker brandId={brandId} selected={value} onClose={() => setPicking(false)} onPick={(ids) => (onChange(ids), setPicking(false))} />}
    </div>
  );
}

function ImagePicker({ brandId, selected, onClose, onPick }: { brandId: ID; selected: ID[]; onClose: () => void; onPick: (ids: ID[]) => void }) {
  const { data } = useApi<Asset[]>(`/api/brain/upload?brandId=${brandId}`, ["asset.created", "asset.updated"]);
  const [sel, setSel] = useState<ID[]>(selected);
  return (
    <Modal
      open
      onClose={onClose}
      title="Pick images"
      sub="Images from this brand's Library."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => onPick(sel)}>
            Use {sel.length} image{sel.length === 1 ? "" : "s"}
          </Button>
        </>
      }
    >
      {!data?.length ? (
        <p className="py-8 text-center text-sm text-ink-3">No images in the Library yet. Upload one instead.</p>
      ) : (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {data.map((a) => {
            const on = sel.includes(a.id);
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setSel(on ? sel.filter((x) => x !== a.id) : [...sel, a.id])}
                className={cx("relative aspect-square overflow-hidden rounded-xl border-2 transition", on ? "border-violet-500" : "border-transparent hover:border-violet-200")}
                title={a.name}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={assetThumbUrl(a.id)} alt={a.name} className="size-full object-cover" />
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

export function DataField({
  def,
  value,
  onChange,
  brandId,
  items,
}: {
  def: FieldDef;
  value: unknown;
  onChange: (v: unknown) => void;
  brandId: ID;
  items: BrainItem[];
}) {
  let control: React.ReactNode;
  switch (def.type) {
    case "text":
    case "url":
      control = <Input type={def.type === "url" ? "url" : "text"} value={(value as string) ?? ""} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "textarea":
      control = <Textarea value={(value as string) ?? ""} placeholder={def.placeholder} onChange={(e) => onChange(e.target.value)} />;
      break;
    case "chips":
      control = <ChipInput value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} placeholder={def.placeholder} />;
      break;
    case "select":
      control = (
        <Select value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">—</option>
          {def.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      );
      break;
    case "ref": {
      const opts = items.filter((i) => i.section === def.refSection);
      control = (
        <Select value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">{opts.length ? "—" : "None yet"}</option>
          {opts.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title}
            </option>
          ))}
        </Select>
      );
      break;
    }
    case "images":
      control = <ImagesField brandId={brandId} value={Array.isArray(value) ? (value as ID[]) : []} onChange={onChange} />;
      break;
  }
  return (
    <Field label={def.label} hint={def.hint} className={def.type === "chips" || def.type === "images" || def.type === "textarea" ? "sm:col-span-2" : ""}>
      {control}
    </Field>
  );
}
