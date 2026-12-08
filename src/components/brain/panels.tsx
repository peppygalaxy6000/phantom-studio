"use client";
import { useRef, useState } from "react";
import {
  Link2,
  Upload,
  ShoppingBag,
  Sparkles,
  X,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ImagePlus,
  Plus,
  Trash2,
  Plug,
  BarChart3,
  RefreshCw,
} from "lucide-react";
import { Badge, Button, Card, Dropzone, Field, IconButton, Input, Modal, Textarea, cx, useToast } from "@/components/ui";
import { api, assetThumbUrl, useApi } from "@/lib/client";
import type { Asset, Brand, BrainSection, ID, Job } from "@/lib/types";
import { ChipInput } from "./fields";
import { SECTIONS } from "./sections";

const LOADED_AT = Date.now();

// ─── job helpers ────────────────────────────────────────────────────────────
export async function startBrainJob(brandId: ID, kind: Job["kind"], payload: Record<string, unknown>) {
  return api<Job>("/api/brain/jobs", { method: "POST", body: { kind, brandId, payload } });
}

/** Live list of Brain jobs for the brand: running/queued, plus recent failures. */
export function BrainJobs({ brandId }: { brandId: ID }) {
  const { data } = useApi<Job[]>(`/api/jobs?brandId=${brandId}`, ["job.updated"]);
  const [dismissed, setDismissed] = useState<ID[]>([]);
  const { push } = useToast();
  const list = (Array.isArray(data) ? data : [])
    .filter((j) => j.kind.startsWith("brain."))
    .filter((j) => j.status === "queued" || j.status === "running" || (j.status === "error" && (j.finishedAt ?? j.createdAt) > LOADED_AT - 30 * 60_000))
    .filter((j) => !dismissed.includes(j.id));
  if (!list.length) return null;
  const cancel = async (id: ID) => {
    try {
      await api(`/api/jobs/${id}/cancel`, { method: "POST" });
    } catch (e) {
      push({ title: "Couldn't cancel", body: (e as Error).message, tone: "error" });
    }
  };
  return (
    <div className="mb-4 flex flex-col gap-2">
      {list.map((j) => (
        <div
          key={j.id}
          className={cx(
            "glass animate-fade-up relative flex items-center gap-3 overflow-hidden !rounded-2xl px-4 py-2.5",
            j.status === "error" && "border-red-200",
          )}
        >
          {j.status !== "error" && <div className="shimmer pointer-events-none absolute inset-0" />}
          {j.status === "error" ? (
            <AlertTriangle className="size-4 shrink-0 text-bad" />
          ) : j.status === "queued" ? (
            <span className="size-2 shrink-0 rounded-full bg-violet-300" />
          ) : (
            <Loader2 className="size-4 shrink-0 animate-spin text-violet-600" />
          )}
          <div className="relative min-w-0 flex-1">
            <div className="truncate text-[13.5px] font-medium text-ink">{j.label || j.kind}</div>
            <div className="truncate text-[12px] text-ink-3">
              {j.status === "error" ? j.error ?? "Failed" : j.status === "queued" ? "Waiting for the agent…" : "The agent is working on it"}
            </div>
          </div>
          {j.status === "running" && (
            <div className="relative h-1.5 w-28 overflow-hidden rounded-full bg-violet-100">
              <div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${Math.max(6, Math.round(j.progress * 100))}%` }} />
            </div>
          )}
          {j.status === "error" ? (
            <IconButton label="Dismiss" onClick={() => setDismissed((d) => [...d, j.id])} className="relative">
              <X className="size-3.5" />
            </IconButton>
          ) : (
            <Button size="sm" variant="ghost" className="relative" onClick={() => cancel(j.id)}>
              Cancel
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Fill from links / files / Shopify ──────────────────────────────────────
function parseLinks(s: string) {
  return s
    .split(/[\s,]+/)
    .map((x) => x.trim())
    .filter((x) => /\.[a-z]{2,}/i.test(x));
}

export function FillPanel({ brand, onStarted, hero }: { brand: Brand; onStarted?: () => void; hero?: boolean }) {
  const [links, setLinks] = useState(brand.website ?? "");
  const [sections, setSections] = useState<BrainSection[]>([]);
  const [store, setStore] = useState("");
  const [busy, setBusy] = useState<"links" | "files" | "shopify" | null>(null);
  const { push } = useToast();
  const urls = parseLinks(links);

  const fill = async () => {
    setBusy("links");
    try {
      await startBrainJob(brand.id, "brain.fill_from_links", { urls, ...(sections.length ? { sections } : {}) });
      push({ title: "The agent is reading your links", body: "Sections fill in as it finds things.", tone: "success" });
      setLinks("");
      onStarted?.();
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  const files = async (fs: File[]) => {
    setBusy("files");
    try {
      const fd = new FormData();
      fd.set("brandId", brand.id);
      fs.forEach((f) => fd.append("files", f));
      await api("/api/brain/import", { method: "POST", body: fd });
      push({ title: `Reading ${fs.length} file${fs.length === 1 ? "" : "s"}`, body: "Saved to your Library too.", tone: "success" });
      onStarted?.();
    } catch (e) {
      push({ title: "Upload failed", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  const shopify = async () => {
    setBusy("shopify");
    try {
      await startBrainJob(brand.id, "brain.shopify_import", { storeUrl: store.trim() });
      push({ title: "Importing products", body: "Products, prices and images go into Products.", tone: "success" });
      setStore("");
      onStarted?.();
    } catch (e) {
      push({ title: "Couldn't start the import", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={cx("grid gap-4", hero ? "lg:grid-cols-[1.4fr_1fr]" : "")}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
          <Link2 className="size-4 text-violet-600" /> Paste links
        </div>
        <Textarea
          rows={hero ? 4 : 3}
          value={links}
          onChange={(e) => setLinks(e.target.value)}
          placeholder={"yourbrand.com\nyourbrand.com/products/hero-product\ninstagram.com/yourbrand\namazon.com/dp/… (reviews)\ncompetitor.com"}
          className="font-mono text-[13px]"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] text-ink-3">Fill:</span>
          <button
            onClick={() => setSections([])}
            className={cx("rounded-lg px-2 py-0.5 text-[12px] transition", !sections.length ? "bg-violet-100 text-violet-800" : "bg-ink/5 text-ink-3 hover:text-ink")}
          >
            Everything
          </button>
          {SECTIONS.filter((s) => s.id !== "insight").map((s) => {
            const on = sections.includes(s.id);
            return (
              <button
                key={s.id}
                onClick={() => setSections(on ? sections.filter((x) => x !== s.id) : [...sections, s.id])}
                className={cx("rounded-lg px-2 py-0.5 text-[12px] transition", on ? "bg-violet-100 text-violet-800" : "bg-ink/5 text-ink-3 hover:text-ink")}
              >
                {s.label}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] text-ink-3">
            {urls.length ? `${urls.length} link${urls.length === 1 ? "" : "s"} found` : "Site, store, socials, reviews, competitors…"}
          </span>
          <Button variant="ai" loading={busy === "links"} disabled={!urls.length} onClick={fill} icon={<Sparkles className="size-4" />}>
            Fill with AI
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-ink-2">
          <Upload className="size-4 text-violet-600" /> Or drop files
        </div>
        <Dropzone onFiles={files} accept=".pdf,.csv,.txt,.md,.doc,.docx,.json,image/*" className={hero ? "flex-1 py-5" : "py-5"}>
          {busy === "files" ? (
            <Loader2 className="size-5 animate-spin text-violet-600" />
          ) : (
            <>
              <span className="font-medium text-ink-2">Brand guides, briefs, reviews, CSVs</span>
              <span className="text-[12px]">PDF, CSV, docs or images · the agent reads them</span>
            </>
          )}
        </Dropzone>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <ShoppingBag className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-4" />
            <Input value={store} onChange={(e) => setStore(e.target.value)} placeholder="yourstore.myshopify.com" className="pl-9" onKeyDown={(e) => e.key === "Enter" && store.trim() && shopify()} />
          </div>
          <Button loading={busy === "shopify"} disabled={!store.trim()} onClick={shopify}>
            Import products
          </Button>
        </div>
        <span className="-mt-1 text-[11.5px] text-ink-4">Any Shopify store link works. No login needed.</span>
      </div>
    </div>
  );
}

// ─── Branding (stored on Brand) ─────────────────────────────────────────────
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function BrandingPanel({ brand, onChanged }: { brand: Brand; onChanged: () => void }) {
  const [name, setName] = useState(brand.name);
  const [website, setWebsite] = useState(brand.website ?? "");
  const [colors, setColors] = useState<string[]>(brand.colors);
  const [fonts, setFonts] = useState<string[]>(brand.fonts);
  const [hex, setHex] = useState("");
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const { push } = useToast();

  const patch = async (p: Partial<Brand>) => {
    try {
      await api(`/api/brands/${brand.id}`, { method: "PATCH", body: p });
      onChanged();
    } catch (e) {
      push({ title: "Couldn't save branding", body: (e as Error).message, tone: "error" });
    }
  };
  const dirty = name !== brand.name || website !== (brand.website ?? "");
  const saveBasics = async () => {
    if (!name.trim()) return push({ title: "Brand name can't be empty", tone: "error" });
    setBusy(true);
    await patch({ name: name.trim(), website: website.trim() || null });
    setBusy(false);
    push({ title: "Saved", tone: "success" });
  };
  const setColorsAndSave = (c: string[]) => {
    setColors(c);
    patch({ colors: c });
  };
  const addHex = () => {
    const v = hex.trim().startsWith("#") ? hex.trim() : `#${hex.trim()}`;
    if (!HEX.test(v)) return push({ title: "Use a hex color like #7C6CC6", tone: "error" });
    setColorsAndSave([...colors, v.toUpperCase()]);
    setHex("");
  };
  const uploadLogo = async (f: File | undefined) => {
    if (!f) return;
    setLogoBusy(true);
    try {
      const fd = new FormData();
      fd.set("brandId", brand.id);
      fd.set("folder", "Brand");
      fd.append("files", f);
      const [a] = await api<Asset[]>("/api/brain/upload", { method: "POST", body: fd });
      await patch({ logoAssetId: a.id });
    } catch (e) {
      push({ title: "Logo upload failed", body: (e as Error).message, tone: "error" });
    } finally {
      setLogoBusy(false);
    }
  };

  return (
    <Card className="mb-5 p-5">
      <div className="grid gap-6 lg:grid-cols-[auto_1fr_1fr]">
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={() => logoInput.current?.click()}
            className="group relative flex size-28 items-center justify-center overflow-hidden rounded-3xl border border-line bg-white shadow-sm transition hover:border-violet-300"
            title="Upload logo"
          >
            {brand.logoAssetId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetThumbUrl(brand.logoAssetId)} alt="Logo" className="size-full object-contain p-3" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-[12px] text-ink-3">
                <ImagePlus className="size-5" /> Logo
              </span>
            )}
            {logoBusy && (
              <span className="absolute inset-0 flex items-center justify-center bg-white/70">
                <Loader2 className="size-5 animate-spin text-violet-600" />
              </span>
            )}
          </button>
          <div className="flex gap-1">
            <button onClick={() => logoInput.current?.click()} className="text-[12px] font-medium text-violet-700 hover:underline">
              {brand.logoAssetId ? "Replace" : "Upload"}
            </button>
            {brand.logoAssetId && (
              <>
                <span className="text-ink-4">·</span>
                <button onClick={() => patch({ logoAssetId: null })} className="text-[12px] text-ink-3 hover:text-bad">
                  Remove
                </button>
              </>
            )}
          </div>
          <input ref={logoInput} type="file" accept="image/*" hidden onChange={(e) => (uploadLogo(e.target.files?.[0]), (e.target.value = ""))} />
        </div>
        <div className="flex flex-col gap-3">
          <Field label="Brand name">
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Website">
            <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://…" />
          </Field>
          <div>
            <Button size="sm" variant={dirty ? "primary" : "secondary"} disabled={!dirty} loading={busy} onClick={saveBasics}>
              Save
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Field label="Colors">
            <div className="flex flex-wrap items-center gap-2">
              {colors.map((c, i) => (
                <div key={c + i} className="group relative">
                  <label className="block size-10 cursor-pointer overflow-hidden rounded-xl border border-line shadow-sm" style={{ background: c }} title={c}>
                    <input
                      type="color"
                      value={c.length === 7 ? c : "#000000"}
                      className="invisible"
                      onChange={(e) => setColors(colors.map((x, j) => (j === i ? e.target.value.toUpperCase() : x)))}
                      onBlur={() => patch({ colors })}
                    />
                  </label>
                  <button
                    aria-label={`Remove ${c}`}
                    onClick={() => setColorsAndSave(colors.filter((_, j) => j !== i))}
                    className="absolute -top-1.5 -right-1.5 hidden rounded-full border border-line bg-white p-0.5 text-ink-3 shadow group-hover:block hover:text-bad"
                  >
                    <X className="size-2.5" />
                  </button>
                  <div className="mt-0.5 text-center font-mono text-[9.5px] text-ink-3">{c}</div>
                </div>
              ))}
              <div className="flex items-center gap-1 self-start">
                <Input value={hex} onChange={(e) => setHex(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addHex()} placeholder="#hex" className="h-10 w-24 font-mono text-[12px]" />
                <IconButton label="Add color" onClick={addHex} className="size-10">
                  <Plus className="size-4" />
                </IconButton>
              </div>
            </div>
          </Field>
          <Field label="Fonts">
            <ChipInput
              value={fonts}
              onChange={(f) => {
                setFonts(f);
                patch({ fonts: f });
              }}
              placeholder="e.g. Inter, Playfair Display"
            />
          </Field>
        </div>
      </div>
    </Card>
  );
}

// ─── Connections (optional) ─────────────────────────────────────────────────
type IntegrationState = { connected: boolean; config: Record<string, unknown> | null };
function normalizeIntegrations(raw: unknown): Record<"shopify" | "meta", IntegrationState> {
  const pick = (v: unknown): IntegrationState => {
    if (!v) return { connected: false, config: null };
    if (typeof v === "object") {
      const o = v as Record<string, unknown>;
      const cfg = (o.config as Record<string, unknown>) ?? o;
      return { connected: o.connected !== undefined ? !!o.connected : Object.keys(cfg).length > 0, config: cfg };
    }
    return { connected: !!v, config: null };
  };
  if (Array.isArray(raw)) {
    const find = (k: string) => raw.find((x) => (x as { kind?: string }).kind === k);
    return { shopify: pick(find("shopify")), meta: pick(find("meta")) };
  }
  const o = (raw ?? {}) as Record<string, unknown>;
  return { shopify: pick(o.shopify), meta: pick(o.meta) };
}

const HOWTO = {
  meta: [
    "Open business.facebook.com → Settings → Users → System users.",
    "Add a system user (Admin), then “Generate new token” for your app with ads_read, ads_management and business_management.",
    "Copy your ad account ID from Ads Manager (the number after act_).",
    "Paste both below. Ads are always published paused.",
  ],
  shopify: [
    "Product import already works with just your store link (no login).",
    "For private products or order data: Shopify admin → Settings → Apps → Develop apps → Create an app.",
    "Give it read_products (and read_orders if you want sales data), install it, and copy the Admin API access token.",
  ],
};

export function ConnectionsPanel({ brand }: { brand: Brand }) {
  const { data, reload, error } = useApi<unknown>(`/api/integrations?brandId=${brand.id}`);
  const st = normalizeIntegrations(data);
  const [open, setOpen] = useState<"meta" | "shopify" | null>(null);
  const { push } = useToast();
  const [pulling, setPulling] = useState(false);

  const pullPerformance = async () => {
    setPulling(true);
    try {
      await startBrainJob(brand.id, "brain.meta_performance", { days: 30 });
      push({ title: "Pulling ad performance", body: "Winners and lessons land in Insights.", tone: "success" });
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    } finally {
      setPulling(false);
    }
  };

  const cards = [
    {
      kind: "shopify" as const,
      title: "Shopify",
      icon: ShoppingBag,
      body: "Sync products, images and prices. Store link import works without connecting.",
    },
    {
      kind: "meta" as const,
      title: "Meta Ads",
      icon: BarChart3,
      body: "Read what's winning in your ad account, and publish finished videos as paused ads.",
    },
  ];
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center gap-2">
        <Plug className="size-4 text-violet-600" />
        <span className="text-[13px] font-medium text-ink-2">Level up (optional)</span>
        {error && <span className="text-[11px] text-ink-4">· connections unavailable right now</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map((c) => {
          const s = st[c.kind];
          return (
            <Card key={c.kind} className="flex flex-col gap-3 p-4">
              <div className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                  <c.icon className="size-4.5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 font-medium text-ink">
                    {c.title}
                    {s.connected ? (
                      <Badge tone="green">
                        <CheckCircle2 className="size-3" /> Connected
                      </Badge>
                    ) : (
                      <Badge>Not connected</Badge>
                    )}
                  </div>
                  <div className="text-[12.5px] text-ink-3">{c.body}</div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={s.connected ? "secondary" : "primary"} onClick={() => setOpen(c.kind)}>
                  {s.connected ? "Manage" : "Connect"}
                </Button>
                {c.kind === "meta" && (
                  <Button
                    size="sm"
                    variant="ai"
                    icon={<RefreshCw className="size-3.5" />}
                    loading={pulling}
                    onClick={() => (s.connected ? pullPerformance() : setOpen("meta"))}
                  >
                    Pull ad performance
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      {open && <ConnectModal brand={brand} kind={open} state={st[open]} onClose={() => setOpen(null)} onSaved={reload} />}
    </div>
  );
}

function ConnectModal({
  brand,
  kind,
  state,
  onClose,
  onSaved,
}: {
  brand: Brand;
  kind: "meta" | "shopify";
  state: IntegrationState;
  onClose: () => void;
  onSaved: () => void;
}) {
  const cfg = state.config ?? {};
  const [a, setA] = useState(String(cfg[kind === "meta" ? "adAccountId" : "storeUrl"] ?? (kind === "shopify" ? brand.website ?? "" : "")));
  const [b, setB] = useState("");
  const [c, setC] = useState(String(cfg.pageId ?? ""));
  const [busy, setBusy] = useState<"save" | "test" | "remove" | null>(null);
  const { push } = useToast();
  const config =
    kind === "meta"
      ? { adAccountId: a.trim().replace(/^act_/, ""), ...(b.trim() ? { accessToken: b.trim() } : {}), ...(c.trim() ? { pageId: c.trim() } : {}) }
      : { storeUrl: a.trim(), ...(b.trim() ? { adminToken: b.trim() } : {}) };

  const save = async () => {
    setBusy("save");
    try {
      await api("/api/integrations", { method: "PUT", body: { brandId: brand.id, kind, config } });
      push({ title: `${kind === "meta" ? "Meta" : "Shopify"} connected`, tone: "success" });
      onSaved();
      onClose();
    } catch (e) {
      push({ title: "Couldn't connect", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  const test = async () => {
    setBusy("test");
    try {
      const r = await api<{ ok: boolean; message?: string }>(`/api/integrations/${kind}/test`, { method: "POST", body: { brandId: brand.id, config } });
      push({ title: r.ok ? "Connection works" : "Connection failed", body: r.message, tone: r.ok ? "success" : "error" });
    } catch (e) {
      push({ title: "Test failed", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setBusy("remove");
    try {
      await api(`/api/integrations?brandId=${brand.id}&kind=${kind}`, { method: "DELETE" });
      onSaved();
      onClose();
    } catch (e) {
      push({ title: "Couldn't disconnect", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(null);
    }
  };
  const canSave = kind === "meta" ? !!a.trim() && (!!b.trim() || state.connected) : !!a.trim();

  return (
    <Modal
      open
      onClose={onClose}
      title={kind === "meta" ? "Connect Meta Ads" : "Connect Shopify"}
      sub="Optional. Everything works without it; this unlocks live data."
      width={560}
      footer={
        <>
          {state.connected && (
            <Button variant="danger" className="mr-auto" loading={busy === "remove"} onClick={remove} icon={<Trash2 className="size-4" />}>
              Disconnect
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy === "test"} disabled={!canSave} onClick={test}>
            Test
          </Button>
          <Button variant="primary" loading={busy === "save"} disabled={!canSave} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <ol className="glass-inset mb-4 flex list-decimal flex-col gap-1.5 py-3 pr-4 pl-8 text-[13px] text-ink-2">
        {HOWTO[kind].map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <div className="flex flex-col gap-3">
        {kind === "meta" ? (
          <>
            <Field label="Ad account ID">
              <Input value={a} onChange={(e) => setA(e.target.value)} placeholder="1234567890" className="font-mono" />
            </Field>
            <Field label="Access token" hint={state.connected ? "Saved. Leave empty to keep it." : "Stored only on this computer."}>
              <Input type="password" value={b} onChange={(e) => setB(e.target.value)} placeholder="EAAG…" className="font-mono" />
            </Field>
            <Field label="Facebook Page ID (for publishing)" hint="Optional. Needed only to publish ads.">
              <Input value={c} onChange={(e) => setC(e.target.value)} placeholder="1029384756" className="font-mono" />
            </Field>
          </>
        ) : (
          <>
            <Field label="Store URL">
              <Input value={a} onChange={(e) => setA(e.target.value)} placeholder="yourstore.myshopify.com" />
            </Field>
            <Field label="Admin API token (optional)" hint={state.connected ? "Leave empty to keep the saved one." : "Only for private products or order data."}>
              <Input type="password" value={b} onChange={(e) => setB(e.target.value)} placeholder="shpat_…" className="font-mono" />
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}

export function GenerateModal({
  brandId,
  kind,
  items,
  onClose,
  defaultAngleId,
}: {
  brandId: ID;
  kind: "brain.generate_angles" | "brain.generate_hooks";
  items: { id: ID; title: string; section: BrainSection }[];
  onClose: () => void;
  defaultAngleId?: ID;
}) {
  const personas = items.filter((i) => i.section === "persona");
  const products = items.filter((i) => i.section === "product");
  const angles = items.filter((i) => i.section === "angle");
  const [count, setCount] = useState(kind === "brain.generate_angles" ? 5 : 8);
  const [personaId, setPersonaId] = useState("");
  const [productId, setProductId] = useState("");
  const [angleId, setAngleId] = useState(defaultAngleId ?? angles[0]?.id ?? "");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const go = async () => {
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { count, ...(notes.trim() ? { notes: notes.trim() } : {}) };
      if (kind === "brain.generate_angles") Object.assign(payload, personaId ? { personaId } : {}, productId ? { productId } : {});
      else payload.angleId = angleId;
      await startBrainJob(brandId, kind, payload);
      push({ title: kind === "brain.generate_angles" ? "Generating angles" : "Writing hooks", body: "They'll appear here as they're ready.", tone: "success" });
      onClose();
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  const sel = "h-9.5 w-full rounded-xl border border-line-2 bg-white/80 px-3 text-sm outline-none focus:border-violet-400";
  return (
    <Modal
      open
      onClose={onClose}
      title={kind === "brain.generate_angles" ? "Generate angles" : "Write hooks"}
      sub={kind === "brain.generate_angles" ? "From your customers, products and insights." : "Opening lines for the first 3 seconds."}
      width={520}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="ai" loading={busy} disabled={kind === "brain.generate_hooks" && !angleId} onClick={go} icon={<Sparkles className="size-4" />}>
            Generate {count}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {kind === "brain.generate_angles" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="For customer">
              <select className={sel} value={personaId} onChange={(e) => setPersonaId(e.target.value)}>
                <option value="">All customers</option>
                {personas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Product">
              <select className={sel} value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">All products</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : (
          <Field label="Angle" hint={angles.length ? undefined : "Add or generate an angle first."}>
            <select className={sel} value={angleId} onChange={(e) => setAngleId(e.target.value)}>
              {!angles.length && <option value="">No angles yet</option>}
              {angles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="How many">
          <div className="flex gap-1.5">
            {[3, 5, 8, 12].map((n) => (
              <button
                key={n}
                onClick={() => setCount(n)}
                className={cx("h-9 w-12 rounded-xl text-sm font-medium transition", count === n ? "bg-violet-100 text-violet-800" : "bg-ink/5 text-ink-2 hover:bg-ink/10")}
              >
                {n}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Direction (optional)">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Lean into skepticism · use reviews · avoid price talk…" />
        </Field>
      </div>
    </Modal>
  );
}
