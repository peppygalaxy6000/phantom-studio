"use client";
// Brand part of first-run setup: brand → products → customers → voice → connections → finish.
// Reuses the Brain's own forms and cards so what people fill here is exactly what the Brain shows.
import { useState } from "react";
import { Check, Plus, ShoppingBag, Sparkles, Wand2 } from "lucide-react";
import { Button, Field, Input, cx, useConfirm, useToast } from "@/components/ui";
import { api, useApi, useStudio } from "@/lib/client";
import type { Brand, BrainItem, BrainSection, Job } from "@/lib/types";
import { BrainJobs, BrandingPanel, ConnectionsPanel, startBrainJob } from "@/components/brain/panels";
import { ItemCard, ItemEditor } from "@/components/brain/ItemCard";
import { SECTION } from "@/components/brain/sections";

export function StepHead({ n, total, title, sub }: { n: number; total: number; title: string; sub: string }) {
  return (
    <div className="mb-6">
      <div className="label-caps">
        Step {n} of {total}
      </div>
      <h1 className="mt-1 font-serif text-[36px] leading-tight">{title}</h1>
      <p className="mt-1 text-sm text-ink-3">{sub}</p>
    </div>
  );
}

/** True while any Brain job for this brand is queued or running. */
export function useBrainBusy(brandId: string | null) {
  const { data } = useApi<Job[]>(brandId ? `/api/jobs?brandId=${brandId}` : null, ["job.updated"]);
  return (Array.isArray(data) ? data : []).some((j) => j.kind.startsWith("brain.") && (j.status === "queued" || j.status === "running"));
}

export function useSectionItems(brandId: string | null, section: BrainSection) {
  const r = useApi<BrainItem[]>(brandId ? `/api/brain?brandId=${brandId}&section=${section}` : null, ["brain.updated"]);
  return { ...r, items: Array.isArray(r.data) ? r.data : [] };
}

// ─── Brand ──────────────────────────────────────────────────────────────────
export function BrandStep({ n, total }: { n: number; total: number }) {
  const { brand, setBrand, reload } = useStudio();
  const [name, setName] = useState("");
  const [site, setSite] = useState("");
  const [fill, setFill] = useState(true);
  const [busy, setBusy] = useState(false);
  const { push } = useToast();

  const create = async () => {
    if (!name.trim()) return push({ title: "Give your brand a name", tone: "error" });
    setBusy(true);
    try {
      const b = await api<Brand>("/api/brands", { method: "POST", body: { name: name.trim(), website: site.trim() || null } });
      await setBrand(b.id);
      await reload();
      if (fill && site.trim()) {
        await startBrainJob(b.id, "brain.fill_from_links", { urls: [site.trim()] });
        push({ title: "The agent is reading your website", body: "It fills your products, customers and voice while you set up your look." });
      }
    } catch (e) {
      push({ title: "Couldn't create the brand", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  if (!brand)
    return (
      <>
        <StepHead n={n} total={total} title="Your brand" sub="Each brand gets its own Brain, board and Library. You can add more any time." />
        <div className="flex flex-col gap-4">
          <Field label="Brand name">
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Skincare" />
          </Field>
          <Field label="Website or store link" hint="Shopify stores work without logging in.">
            <Input value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://acmeskin.com" />
          </Field>
          <label className={cx("glass-inset flex cursor-pointer items-start gap-3 px-4 py-3", !site.trim() && "opacity-50")}>
            <input type="checkbox" className="mt-0.5 size-4 accent-violet-600" checked={fill} disabled={!site.trim()} onChange={(e) => setFill(e.target.checked)} />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Sparkles className="size-3.5 text-violet-600" /> Fill everything from my website (recommended)
              </span>
              <span className="mt-0.5 block text-xs text-ink-3">
                The agent reads your site and drafts your products, customers and voice. You review each one in the next steps.
              </span>
            </span>
          </label>
          <div className="flex justify-end">
            <Button variant="primary" loading={busy} disabled={!name.trim()} onClick={create}>
              Create brand
            </Button>
          </div>
        </div>
      </>
    );

  return (
    <>
      <StepHead n={n} total={total} title="Your brand's look" sub="Logo, colors and fonts. The agent uses them for on-screen text, end cards and the overall feel." />
      <BrainJobs brandId={brand.id} />
      <BrandingPanel brand={brand} onChanged={reload} />
    </>
  );
}

// ─── One or more Brain sections, reviewed and edited in place ───────────────
export function SectionStep({
  n,
  total,
  title,
  sub,
  sections,
  required,
}: {
  n: number;
  total: number;
  title: string;
  sub: string;
  sections: BrainSection[];
  /** Section that needs at least one item before Continue (shown as a hint). */
  required?: BrainSection;
}) {
  const { brand } = useStudio();
  if (!brand) return <p className="text-sm text-ink-3">Create your brand first.</p>;
  return (
    <>
      <StepHead n={n} total={total} title={title} sub={sub} />
      <BrainJobs brandId={brand.id} />
      <div className="flex flex-col gap-6">
        {sections.map((s) => (
          <SectionBlock key={s} brand={brand} section={s} required={s === required} showLabel={sections.length > 1} />
        ))}
      </div>
    </>
  );
}

function SectionBlock({ brand, section, required, showLabel }: { brand: Brand; section: BrainSection; required: boolean; showLabel: boolean }) {
  const def = SECTION[section];
  const { items, reload } = useSectionItems(brand.id, section);
  const all = useApi<BrainItem[]>(`/api/brain?brandId=${brand.id}`, ["brain.updated"]);
  const busy = useBrainBusy(brand.id);
  const [adding, setAdding] = useState(false);
  const [store, setStore] = useState("");
  const [starting, setStarting] = useState<"ai" | "shopify" | null>(null);
  const { confirm, dialog } = useConfirm();
  const { push } = useToast();

  const fillAi = async () => {
    if (!brand.website) return push({ title: "Add your website first", body: "Go back to the brand step and add your site or store link.", tone: "error" });
    setStarting("ai");
    try {
      await startBrainJob(brand.id, "brain.fill_from_links", { urls: [brand.website], sections: [section] });
      push({ title: `The agent is filling ${def.label.toLowerCase()}`, body: "New items show up here as it writes them. Review and edit them after." });
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    } finally {
      setStarting(null);
    }
  };
  const importShopify = async () => {
    const url = store.trim() || brand.website || "";
    if (!url) return push({ title: "Paste your store link", tone: "error" });
    setStarting("shopify");
    try {
      await startBrainJob(brand.id, "brain.shopify_import", { storeUrl: url });
      push({ title: "Importing your products", body: "Names, prices, descriptions and images. No login needed." });
    } catch (e) {
      push({ title: "Couldn't start the import", body: (e as Error).message, tone: "error" });
    } finally {
      setStarting(null);
    }
  };

  return (
    <div>
      {dialog}
      {showLabel && (
        <div className="mb-2 flex items-center gap-2">
          <def.icon className="size-4 text-violet-600" />
          <div className="text-sm font-medium text-ink">{def.label}</div>
          <span className="text-xs text-ink-4">{def.blurb}</span>
        </div>
      )}

      {items.length > 0 && (
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          {items.map((it) => (
            <ItemCard key={it.id} item={it} items={all.data ?? items} confirm={confirm} compact />
          ))}
        </div>
      )}

      {items.length === 0 && !adding && (
        <div className="glass-inset mb-3 px-4 py-4 text-sm text-ink-3">
          {busy ? "The agent is working on it. Items appear here as they're written." : `No ${def.label.toLowerCase()} yet.`}
          {required && !busy && <span className="text-ink-2"> Add at least one to continue.</span>}
        </div>
      )}

      {adding ? (
        <div className="glass p-5">
          <ItemEditor
            brandId={brand.id}
            section={section}
            items={all.data ?? items}
            onDone={() => {
              setAdding(false);
              reload();
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" icon={<Plus className="size-3.5" />} onClick={() => setAdding(true)}>
            Add {def.singular.toLowerCase()}
          </Button>
          {brand.website && (
            <Button size="sm" variant="ai" icon={<Wand2 className="size-3.5" />} loading={starting === "ai"} onClick={fillAi}>
              Fill with AI from my website
            </Button>
          )}
          {section === "product" && (
            <div className="ml-auto flex items-center gap-2">
              <Input className="!h-7.5 w-56 text-[12.5px]" value={store} onChange={(e) => setStore(e.target.value)} placeholder={brand.website ?? "yourstore.myshopify.com"} />
              <Button size="sm" icon={<ShoppingBag className="size-3.5" />} loading={starting === "shopify"} onClick={importShopify}>
                Import from Shopify
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Optional connections ───────────────────────────────────────────────────
export function ConnectStep({ n, total }: { n: number; total: number }) {
  const { brand } = useStudio();
  if (!brand) return null;
  return (
    <>
      <StepHead
        n={n}
        total={total}
        title="Level up (optional)"
        sub="Connect Shopify for private products and sales data, and Meta to learn from your ad results and publish finished ads as paused. Skip this if you just want to make videos."
      />
      <ConnectionsPanel brand={brand} />
    </>
  );
}

// ─── Finish ─────────────────────────────────────────────────────────────────
export function FinishStep({ n, total, angles, setAngles }: { n: number; total: number; angles: boolean; setAngles: (v: boolean) => void }) {
  const { brand } = useStudio();
  const products = useSectionItems(brand?.id ?? null, "product").items.length;
  const personas = useSectionItems(brand?.id ?? null, "persona").items.length;
  const existingAngles = useSectionItems(brand?.id ?? null, "angle").items.length;
  const providers = useApi<unknown[]>("/api/providers");
  const keys = Array.isArray(providers.data) ? providers.data.length : 0;
  const rows = [
    { ok: !!brand, t: "Brand", d: brand?.name ?? "Not created" },
    { ok: products > 0, t: "Products", d: `${products} added` },
    { ok: personas > 0, t: "Customers", d: `${personas} added` },
    { ok: keys > 0, t: "Generation keys", d: keys ? `${keys} connected` : "None yet: add one in Settings before rendering" },
  ];
  return (
    <>
      <StepHead n={n} total={total} title="You're set" sub="Your Brain is ready. Next: angles to test, then your first video." />
      <div className="flex flex-col gap-2">
        {rows.map((r) => (
          <div key={r.t} className="glass-inset flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className={cx("flex size-5 items-center justify-center rounded-full", r.ok ? "bg-violet-600 text-white" : "bg-ink/10 text-ink-4")}>
              {r.ok ? <Check className="size-3" /> : null}
            </span>
            <span className="font-medium text-ink">{r.t}</span>
            <span className="ml-auto text-ink-3">{r.d}</span>
          </div>
        ))}
      </div>
      <label className="glass-inset mt-4 flex cursor-pointer items-start gap-3 px-4 py-3">
        <input type="checkbox" className="mt-0.5 size-4 accent-violet-600" checked={angles} onChange={(e) => setAngles(e.target.checked)} />
        <span>
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Sparkles className="size-3.5 text-violet-600" /> Write my first angles and hooks
          </span>
          <span className="mt-0.5 block text-xs text-ink-3">
            The agent drafts 5 angles to test, each with 3 hooks, from your products and customers.
            {existingAngles > 0 && ` You already have ${existingAngles}; these are added on top.`}
          </span>
        </span>
      </label>
    </>
  );
}
