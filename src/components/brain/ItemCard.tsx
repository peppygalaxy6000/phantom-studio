"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pin, PinOff, Pencil, Sparkles, Trash2, MoreHorizontal, ExternalLink, Check, Clapperboard } from "lucide-react";
import { Badge, Button, Card, IconButton, Input, Menu, Modal, Prose, Textarea, cx, useToast, Field } from "@/components/ui";
import { api, assetThumbUrl } from "@/lib/client";
import type { BrainItem, ID } from "@/lib/types";
import { DataField } from "./fields";
import { SECTION, SOURCE_LABEL } from "./sections";

/** Items the agent adds after the page loaded get a highlight. */
const LOADED_AT = Date.now();

const STATUS_TONE: Record<string, "neutral" | "violet" | "blue" | "green" | "amber" | "red"> = {
  idea: "neutral",
  approved: "violet",
  testing: "blue",
  used: "blue",
  winner: "green",
  dead: "red",
  do: "green",
  dont: "red",
};

/** Read-only rendering of an item's structured data. */
function DataView({ item, items }: { item: BrainItem; items: BrainItem[] }) {
  const def = SECTION[item.section];
  const d = item.data as Record<string, unknown>;
  const rows = def.fields.filter((f) => f.key !== "status" && f.key !== "kind" && f.key !== "type");
  return (
    <div className="mt-3 flex flex-col gap-2.5">
      {rows.map((f) => {
        const v = d[f.key];
        if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) return null;
        if (f.type === "chips")
          return (
            <div key={f.key}>
              <div className="label-caps mb-1">{f.label}</div>
              <div className="flex flex-wrap gap-1">
                {(v as string[]).map((c, i) => (
                  <span key={i} className="rounded-lg bg-ink/[0.045] px-2 py-0.5 text-[12.5px] text-ink-2">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          );
        if (f.type === "images")
          return (
            <div key={f.key} className="flex gap-1.5">
              {(v as ID[]).slice(0, 6).map((id) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={id} src={assetThumbUrl(id)} alt="" className="size-12 rounded-lg border border-line object-cover" />
              ))}
            </div>
          );
        if (f.type === "ref") {
          const ref = items.find((i) => i.id === v);
          return ref ? (
            <div key={f.key} className="text-[13px] text-ink-3">
              {f.label}: <span className="text-ink-2">{ref.title}</span>
            </div>
          ) : null;
        }
        if (f.type === "url")
          return (
            <a key={f.key} href={String(v)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 truncate text-[13px] text-violet-700 hover:underline">
              {f.label} <ExternalLink className="size-3" />
            </a>
          );
        return (
          <div key={f.key} className="text-[13px] text-ink-3">
            {f.label}: <span className="text-ink-2">{String(v)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ItemEditor({
  brandId,
  section,
  item,
  items,
  initial,
  onDone,
  onCancel,
}: {
  brandId: ID;
  section: BrainItem["section"];
  item?: BrainItem;
  items: BrainItem[];
  initial?: Record<string, unknown>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const def = SECTION[section];
  const [title, setTitle] = useState(item?.title ?? "");
  const [body, setBody] = useState(item?.body ?? "");
  const [data, setData] = useState<Record<string, unknown>>({ ...(initial ?? {}), ...(item?.data ?? {}) });
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const save = async () => {
    if (!title.trim()) return push({ title: `${def.titleLabel} is required`, tone: "error" });
    setBusy(true);
    try {
      if (item) await api(`/api/brain/${item.id}`, { method: "PATCH", body: { title, body, data } });
      else await api("/api/brain", { method: "POST", body: { brandId, section, title, body, data } });
      onDone();
    } catch (e) {
      push({ title: "Couldn't save", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className="flex flex-col gap-4"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
      }}
    >
      <Field label={def.titleLabel}>
        <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={def.titlePlaceholder} />
      </Field>
      <Field label={def.bodyLabel}>
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={def.bodyPlaceholder} rows={3} />
      </Field>
      {def.fields.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {def.fields.map((f) => (
            <DataField key={f.key} def={f} value={data[f.key]} brandId={brandId} items={items} onChange={(v) => setData((d) => ({ ...d, [f.key]: v }))} />
          ))}
        </div>
      )}
      <div className="flex items-center justify-end gap-2 pt-1">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="primary" loading={busy} onClick={save} icon={<Check className="size-4" />}>
          {item ? "Save" : `Add ${def.singular.toLowerCase()}`}
        </Button>
      </div>
    </div>
  );
}

export function ItemCard({
  item,
  items,
  confirm,
  selectable,
  selected,
  onSelect,
  compact,
  actions,
}: {
  actions?: React.ReactNode;
  item: BrainItem;
  items: BrainItem[];
  confirm: (title: string, body?: string) => Promise<boolean>;
  selectable?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { push } = useToast();
  const d = item.data as Record<string, unknown>;
  const status = (d.status ?? d.kind) as string | undefined;
  const isNew = item.source !== "manual" && item.createdAt > LOADED_AT;

  const patch = async (p: Partial<BrainItem>) => {
    try {
      await api(`/api/brain/${item.id}`, { method: "PATCH", body: p });
    } catch (e) {
      push({ title: "Couldn't update", body: (e as Error).message, tone: "error" });
    }
  };
  const remove = async () => {
    if (!(await confirm(`Delete "${item.title}"?`, "It's removed from the Brain. The agent stops using it."))) return;
    try {
      await api(`/api/brain/${item.id}`, { method: "DELETE" });
    } catch (e) {
      push({ title: "Couldn't delete", body: (e as Error).message, tone: "error" });
    }
  };
  const aiEdit = async () => {
    if (!instruction.trim()) return;
    setBusy(true);
    try {
      await api("/api/brain/jobs", { method: "POST", body: { kind: "brain.ai_edit", brandId: item.brandId, payload: { itemId: item.id, instruction } } });
      push({ title: "The agent is editing it", body: item.title });
      setAiOpen(false);
      setInstruction("");
    } catch (e) {
      push({ title: "Couldn't start the edit", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (editing)
    return (
      <Card className="animate-scale-in p-5 ring-2 ring-violet-200">
        <ItemEditor brandId={item.brandId} section={item.section} item={item} items={items} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      </Card>
    );

  const long = item.body.length > 220;
  return (
    <Card
      className={cx(
        "group animate-fade-up relative p-4 transition hover:shadow-[var(--shadow-glass-lg)]",
        item.pinned && "border-violet-200",
        selected && "ring-2 ring-violet-500",
        isNew && "shadow-[0_0_0_2px_var(--color-violet-300),var(--shadow-glass-lg)]",
      )}
    >
      <div className="flex items-start gap-3">
        {selectable && (
          <button
            aria-label={selected ? "Deselect" : "Select"}
            onClick={onSelect}
            className={cx(
              "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition",
              selected ? "border-violet-600 bg-violet-600 text-white" : "border-line-2 bg-white hover:border-violet-400",
            )}
          >
            {selected && <Check className="size-3.5" />}
          </button>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3 className={cx("min-w-0 flex-1 leading-snug font-medium text-ink", compact ? "text-[14px]" : "text-[15px]")}>{item.title}</h3>
            <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition group-hover:opacity-100">
              <IconButton label={item.pinned ? "Unpin" : "Pin"} onClick={() => patch({ pinned: !item.pinned })}>
                {item.pinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              </IconButton>
              <IconButton label="Edit with AI" onClick={() => setAiOpen(true)} className="hover:text-violet-700">
                <Sparkles className="size-3.5" />
              </IconButton>
              <Menu
                trigger={
                  <IconButton label="More">
                    <MoreHorizontal className="size-4" />
                  </IconButton>
                }
                items={[
                  { label: "Edit", icon: <Pencil className="size-3.5" />, onClick: () => setEditing(true) },
                  { label: "Edit with AI", icon: <Sparkles className="size-3.5" />, onClick: () => setAiOpen(true) },
                  ...(item.section === "hook" || item.section === "angle"
                    ? [
                        {
                          label: "Make a video from this",
                          icon: <Clapperboard className="size-3.5" />,
                          onClick: () => {
                            const angle = item.section === "angle" ? item.id : (d.angleId as string | undefined);
                            const qs = new URLSearchParams({ new: "1" });
                            if (angle) qs.set("angle", angle);
                            if (item.section === "hook") qs.set("hooks", item.id);
                            router.push(`/create?${qs}`);
                          },
                        },
                      ]
                    : []),
                  "sep",
                  { label: "Delete", icon: <Trash2 className="size-3.5" />, danger: true, onClick: remove },
                ]}
              />
            </div>
          </div>
          {item.body && (
            <div className={cx("mt-1.5", !expanded && long && "max-h-[6.4rem] overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]")}>
              <Prose text={item.body} />
            </div>
          )}
          {long && (
            <button className="mt-1 text-[12px] font-medium text-violet-700 hover:underline" onClick={() => setExpanded(!expanded)}>
              {expanded ? "Show less" : "Show more"}
            </button>
          )}
          {!compact && <DataView item={item} items={items} />}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {status && <Badge tone={STATUS_TONE[status] ?? "neutral"}>{status === "dont" ? "Don't" : status[0].toUpperCase() + status.slice(1)}</Badge>}
            {typeof d.type === "string" && d.type && <Badge>{d.type}</Badge>}
            <Badge tone={item.source === "manual" ? "neutral" : "violet"}>
              {item.source !== "manual" && <Sparkles className="size-2.5" />}
              {SOURCE_LABEL[item.source] ?? item.source}
            </Badge>
            {item.sourceUrl && (
              <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex max-w-56 items-center gap-1 truncate text-[11px] text-ink-3 hover:text-violet-700">
                <ExternalLink className="size-3 shrink-0" />
                <span className="truncate">{item.sourceUrl.replace(/^https?:\/\/(www\.)?/, "")}</span>
              </a>
            )}
            {item.pinned && <Pin className="size-3 text-violet-500" />}
          </div>
          {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
      <Modal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        title="Edit with AI"
        sub={item.title}
        width={520}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAiOpen(false)}>
              Cancel
            </Button>
            <Button variant="ai" loading={busy} disabled={!instruction.trim()} onClick={aiEdit} icon={<Sparkles className="size-4" />}>
              Edit
            </Button>
          </>
        }
      >
        <Textarea
          autoFocus
          rows={3}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && aiEdit()}
          placeholder="Make it punchier · add 3 objections from reviews · rewrite in their words…"
        />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["Make it more specific", "Add more detail from the website", "Rewrite in the customer's words", "Shorten it"].map((s) => (
            <button key={s} onClick={() => setInstruction(s)} className="rounded-lg border border-line bg-white/70 px-2.5 py-1 text-[12px] text-ink-2 hover:border-violet-300 hover:text-violet-800">
              {s}
            </button>
          ))}
        </div>
      </Modal>
    </Card>
  );
}
