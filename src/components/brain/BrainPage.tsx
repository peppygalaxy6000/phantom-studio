"use client";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Sparkles, Brain as BrainIcon, Clapperboard, Download, Lightbulb, Swords, X, Wand2 } from "lucide-react";
import { Button, Card, EmptyState, Modal, Spinner, cx, useConfirm, useToast } from "@/components/ui";
import { useApi, useStudio } from "@/lib/client";
import type { Brand, BrainItem, BrainSection, ID } from "@/lib/types";
import { ItemCard, ItemEditor } from "./ItemCard";
import { BrainJobs, BrandingPanel, ConnectionsPanel, FillPanel, GenerateModal, startBrainJob } from "./panels";
import { SECTION, SECTIONS } from "./sections";

function completeness(items: BrainItem[], brand: Brand) {
  let got = 0;
  let total = 0;
  for (const s of SECTIONS) {
    if (!s.target) continue;
    total += 1;
    const n = items.filter((i) => i.section === s.id).length + (s.id === "branding" && (brand.colors.length || brand.logoAssetId) ? 1 : 0);
    got += Math.min(1, n / s.target);
  }
  return Math.round((got / total) * 100);
}

export function BrainPage() {
  const { brand, brandId, reload: reloadStudio } = useStudio();
  const params = useSearchParams();
  const router = useRouter();
  const section = (SECTIONS.find((s) => s.id === params.get("section"))?.id ?? "overview") as BrainSection;
  const setSection = (s: BrainSection) => router.replace(`/brain?section=${s}`, { scroll: false });
  const { data, loading } = useApi<BrainItem[]>(brandId ? `/api/brain?brandId=${brandId}` : null, ["brain.updated"]);
  const items = useMemo(() => data ?? [], [data]);
  // /brain?fill=1 (from the command bar) opens the fill dialog.
  const [fillOpen, setFillOpen] = useState(() => params.get("fill") === "1");

  if (!brand) {
    return (
      <EmptyState
        icon={<BrainIcon className="size-5" />}
        title="Create a brand first"
        body="Use the brand menu at the top left to add your first brand. Each brand has its own Brain."
      />
    );
  }

  const score = completeness(items, brand);
  const sparse = !loading && score < 40;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="label-caps mb-1">Brain · {brand.name}</div>
          <h1 className="font-serif text-[40px] leading-none text-ink">
            Everything the agent <span className="text-gradient italic">knows</span>
          </h1>
        </div>
        {!sparse && (
          <Button variant="ai" icon={<Sparkles className="size-4" />} onClick={() => setFillOpen(true)}>
            Add from links or files
          </Button>
        )}
      </div>

      {sparse && (
        <Card className="relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-violet-300/30 blur-3xl" />
          <div className="relative mb-5 flex items-start gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-400 to-violet-700 text-white shadow-lg shadow-violet-500/30">
              <Wand2 className="size-5" />
            </div>
            <div>
              <h2 className="font-serif text-[28px] leading-tight text-ink">Fill your Brain in one go</h2>
              <p className="mt-1 max-w-2xl text-sm text-ink-3">
                Paste your site, store, socials, reviews and competitors. The agent reads them and fills your products, customers, angles and voice. You can edit
                everything after, or add it by hand.
              </p>
            </div>
          </div>
          <div className="relative">
            <FillPanel brand={brand} hero />
          </div>
        </Card>
      )}

      <BrainJobs brandId={brand.id} />

      <div className="grid gap-5 lg:grid-cols-[248px_1fr]">
        <Rail items={items} brand={brand} section={section} onSection={setSection} score={score} />
        <div className="min-w-0">
          {loading ? (
            <div className="flex h-60 items-center justify-center">
              <Spinner className="size-6" />
            </div>
          ) : (
            <SectionView key={section + brand.id} brand={brand} section={section} items={items} onBrandChanged={reloadStudio} />
          )}
        </div>
      </div>

      <Modal open={fillOpen} onClose={() => setFillOpen(false)} title="Add to the Brain" sub="The agent reads links and files and fills the right sections." width={860}>
        <FillPanel brand={brand} hero onStarted={() => setFillOpen(false)} />
      </Modal>
    </div>
  );
}

function Rail({ items, brand, section, onSection, score }: { items: BrainItem[]; brand: Brand; section: BrainSection; onSection: (s: BrainSection) => void; score: number }) {
  return (
    <aside className="lg:sticky lg:top-24 lg:self-start">
      <Card className="p-2">
        <div className="px-3 pt-2.5 pb-3">
          <div className="flex items-baseline justify-between">
            <span className="text-[12.5px] font-medium text-ink-2">Brain completeness</span>
            <span className="font-serif text-xl text-violet-700">{score}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-violet-100">
            <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-violet-700 transition-all duration-700" style={{ width: `${score}%` }} />
          </div>
        </div>
        <nav className="flex flex-col gap-0.5">
          {SECTIONS.map((s) => {
            const n = items.filter((i) => i.section === s.id).length;
            const filled = s.target ? n + (s.id === "branding" && (brand.colors.length || brand.logoAssetId) ? 1 : 0) >= s.target : n > 0;
            const active = s.id === section;
            return (
              <button
                key={s.id}
                onClick={() => onSection(s.id)}
                className={cx(
                  "flex h-10 items-center gap-2.5 rounded-xl px-3 text-left text-[13.5px] transition",
                  active ? "bg-white font-medium text-ink shadow-[0_1px_3px_rgb(18_18_22/0.08),0_0_0_1px_rgb(18_18_22/0.04)]" : "text-ink-2 hover:bg-white/60",
                )}
              >
                <s.icon className={cx("size-4", active ? "text-violet-600" : "text-ink-3")} />
                <span className="flex-1">{s.label}</span>
                {n > 0 ? (
                  <span className={cx("rounded-md px-1.5 text-[11px] font-medium", active ? "bg-violet-100 text-violet-800" : "bg-ink/5 text-ink-3")}>{n}</span>
                ) : (
                  s.target > 0 && !filled && <span className="size-1.5 rounded-full bg-amber-400" title="Empty" />
                )}
              </button>
            );
          })}
        </nav>
      </Card>
    </aside>
  );
}

function SectionView({ brand, section, items, onBrandChanged }: { brand: Brand; section: BrainSection; items: BrainItem[]; onBrandChanged: () => void }) {
  const def = SECTION[section];
  const list = items.filter((i) => i.section === section);
  const [adding, setAdding] = useState(false);
  const [gen, setGen] = useState<{ kind: "brain.generate_angles" | "brain.generate_hooks"; angleId?: ID } | null>(null);
  const [fill, setFill] = useState(false);
  const { confirm, dialog } = useConfirm();
  const { push } = useToast();
  const [pulling, setPulling] = useState<ID | null>(null);
  const router = useRouter();

  const pullAds = async (c: BrainItem) => {
    setPulling(c.id);
    try {
      const d = c.data as { adLibraryUrl?: string; url?: string };
      await startBrainJob(brand.id, "brain.adlibrary", { query: d.adLibraryUrl || c.title, competitorId: c.id });
      push({ title: `Pulling ${c.title}'s ads`, body: "They'll appear on the Competitors page.", tone: "success" });
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    } finally {
      setPulling(null);
    }
  };
  const learn = async () => {
    try {
      await startBrainJob(brand.id, "brain.learn", {});
      push({ title: "Learning from your results", body: "New insights will appear here.", tone: "success" });
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    }
  };

  const aiAction =
    def.generate ? (
      <Button variant="ai" icon={<Sparkles className="size-4" />} onClick={() => setGen({ kind: def.generate!.kind as "brain.generate_angles" | "brain.generate_hooks" })}>
        {def.generate.label}
      </Button>
    ) : section === "insight" ? (
      <Button variant="ai" icon={<Lightbulb className="size-4" />} onClick={learn}>
        Learn from results
      </Button>
    ) : (
      <Button variant="ai" icon={<Sparkles className="size-4" />} onClick={() => setFill(true)}>
        Fill with AI
      </Button>
    );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="flex items-center gap-2.5 font-serif text-[30px] leading-tight text-ink">
            <def.icon className="size-5 text-violet-600" />
            {def.label}
          </h2>
          <p className="mt-1 text-sm text-ink-3">{def.blurb}</p>
        </div>
        <div className="flex items-center gap-2">
          {section === "competitor" && (
            <Button icon={<Swords className="size-4" />} onClick={() => router.push("/competitors")}>
              Competitors page
            </Button>
          )}
          {aiAction}
          <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            Add {def.singular.toLowerCase()}
          </Button>
        </div>
      </div>

      {section === "branding" && <BrandingPanel key={JSON.stringify([brand.name, brand.website, brand.colors, brand.fonts, brand.logoAssetId])} brand={brand} onChanged={onBrandChanged} />}

      {adding && (
        <Card className="animate-scale-in mb-4 p-5 ring-2 ring-violet-200">
          <div className="mb-3 font-serif text-xl">New {def.singular.toLowerCase()}</div>
          <ItemEditor
            brandId={brand.id}
            section={section}
            items={items}
            initial={section === "hook" ? { status: "idea" } : section === "angle" ? { status: "idea" } : section === "rule" ? { kind: "do" } : undefined}
            onDone={() => setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        </Card>
      )}

      {section === "angle" || section === "hook" ? (
        <AnglesHooks section={section} items={items} confirm={confirm} onGenerateHooks={(angleId) => setGen({ kind: "brain.generate_hooks", angleId })} />
      ) : list.length === 0 && !adding ? (
        section === "branding" ? null : (
          <EmptyState
            icon={<def.icon className="size-5" />}
            title={`No ${def.label.toLowerCase()} yet`}
            body={def.blurb}
            action={
              <div className="flex gap-2">
                {aiAction}
                <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
                  Add manually
                </Button>
              </div>
            }
          />
        )
      ) : (
        <div className={cx("grid gap-3", section === "rule" || section === "voice" || section === "insight" ? "md:grid-cols-2" : "md:grid-cols-2 2xl:grid-cols-3")}>
          {list.map((it) => (
            <ItemCard
              key={it.id}
              item={it}
              items={items}
              confirm={confirm}
              actions={
                section === "competitor" ? (
                  <Button size="sm" variant="ai" icon={<Download className="size-3.5" />} loading={pulling === it.id} onClick={() => pullAds(it)}>
                    Pull their ads
                  </Button>
                ) : undefined
              }
            />
          ))}
        </div>
      )}

      {section === "insight" && <ConnectionsPanel brand={brand} />}
      {section === "overview" && list.length > 0 && <ConnectionsPanel brand={brand} />}

      {gen && <GenerateModal brandId={brand.id} kind={gen.kind} items={items} defaultAngleId={gen.angleId} onClose={() => setGen(null)} />}
      <Modal open={fill} onClose={() => setFill(false)} title={`Fill ${def.label} with AI`} sub="Paste links or drop files. The agent fills this section and anything else it finds." width={860}>
        <FillPanel brand={brand} hero onStarted={() => setFill(false)} />
      </Modal>
      {dialog}
    </div>
  );
}

function AnglesHooks({
  section,
  items,
  confirm,
  onGenerateHooks,
}: {
  section: "angle" | "hook";
  items: BrainItem[];
  confirm: (t: string, b?: string) => Promise<boolean>;
  onGenerateHooks: (angleId: ID) => void;
}) {
  const angles = items.filter((i) => i.section === "angle");
  const hooks = items.filter((i) => i.section === "hook");
  const router = useRouter();
  const [picked, setSelected] = useState<ID[]>([]);
  const selected = picked.filter((id) => hooks.some((h) => h.id === id));
  const [filter, setFilter] = useState<string>("all");
  const toggle = (id: ID) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const groups = [
    ...angles.map((a) => ({ angle: a as BrainItem | null, hooks: hooks.filter((h) => (h.data as { angleId?: ID }).angleId === a.id) })),
    { angle: null, hooks: hooks.filter((h) => !angles.some((a) => a.id === (h.data as { angleId?: ID }).angleId)) },
  ].filter((g) => g.angle || g.hooks.length);
  const statuses = ["all", "idea", "approved", "testing", "winner", "dead"];
  const visible = groups.filter((g) => !g.angle || filter === "all" || (g.angle.data as { status?: string }).status === filter);

  const makeVideos = () => {
    const first = hooks.find((h) => h.id === selected[0]);
    const angleId = (first?.data as { angleId?: ID })?.angleId;
    const qs = new URLSearchParams({ new: "1", hooks: selected.join(",") });
    if (angleId) qs.set("angle", angleId);
    router.push(`/create?${qs}`);
  };

  if (!groups.length)
    return (
      <EmptyState
        icon={<Sparkles className="size-5" />}
        title={section === "angle" ? "No angles yet" : "No hooks yet"}
        body={section === "angle" ? "Generate angles from your customers and products, or add your own." : "Pick an angle and let the agent write hooks for it, or add your own."}
      />
    );

  return (
    <div className="flex flex-col gap-4">
      {angles.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {statuses.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={cx("h-7 rounded-lg px-2.5 text-[12px] font-medium capitalize transition", filter === s ? "bg-ink text-white" : "bg-white/70 text-ink-3 hover:text-ink")}
            >
              {s === "all" ? "All angles" : s}
            </button>
          ))}
        </div>
      )}
      {visible.map((g) => (
        <div key={g.angle?.id ?? "none"} className="flex flex-col gap-2">
          {g.angle ? (
            <ItemCard
              item={g.angle}
              items={items}
              confirm={confirm}
              actions={
                <>
                  <Button size="sm" variant="ai" icon={<Sparkles className="size-3.5" />} onClick={() => onGenerateHooks(g.angle!.id)}>
                    Write hooks
                  </Button>
                  <Button
                    size="sm"
                    icon={<Clapperboard className="size-3.5" />}
                    onClick={() => router.push(`/create?new=1&angle=${g.angle!.id}`)}
                  >
                    Make a video
                  </Button>
                  <span className="self-center text-[12px] text-ink-3">
                    {g.hooks.length} hook{g.hooks.length === 1 ? "" : "s"}
                  </span>
                </>
              }
            />
          ) : (
            <div className="label-caps mt-2 px-1">Hooks without an angle</div>
          )}
          {g.hooks.length > 0 && (
            <div className={cx("grid gap-2 md:grid-cols-2", g.angle && "ml-6 border-l-2 border-violet-100 pl-4")}>
              {g.hooks.map((h) => (
                <ItemCard key={h.id} item={h} items={items} confirm={confirm} compact selectable selected={selected.includes(h.id)} onSelect={() => toggle(h.id)} />
              ))}
            </div>
          )}
        </div>
      ))}

      {selected.length > 0 && (
        <div className="glass-strong animate-fade-up fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 py-2.5 pr-2.5 pl-5">
          <span className="text-sm font-medium text-ink">
            {selected.length} hook{selected.length === 1 ? "" : "s"} selected
          </span>
          <span className="text-[12px] text-ink-3">→ one video, {selected.length} hook variation{selected.length === 1 ? "" : "s"}</span>
          <Button size="sm" variant="ghost" icon={<X className="size-3.5" />} onClick={() => setSelected([])}>
            Clear
          </Button>
          <Button size="sm" variant="ai" icon={<Clapperboard className="size-3.5" />} onClick={makeVideos}>
            Make videos from these
          </Button>
        </div>
      )}
    </div>
  );
}
