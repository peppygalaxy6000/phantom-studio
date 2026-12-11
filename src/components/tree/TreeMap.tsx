"use client";
// Tree map: every product, its angles, and the ads under each angle, on one pan/zoom canvas.
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ReactFlow, Background, BackgroundVariant, Controls, MiniMap, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ExternalLink, GitBranch, Plug } from "lucide-react";
import { Badge, EmptyState, Modal, Prose, Spinner, cx } from "@/components/ui";
import { assetThumbUrl, assetUrl, fileUrl, useApi, useStudio } from "@/lib/client";
import type { BrainItem, ID, TreeView } from "@/lib/types";
import { LEVEL_COLOR, nodeTypes, type Level, type TreeNodeData } from "./treeNodes";
import { adProduct, angleProduct, buildTree, statusLabel, type TreeAd } from "./treeLayout";

type Open = { level: Level; id: string } | null;

export function TreeMap() {
  const { brand, brandId } = useStudio();
  const { data, loading } = useApi<TreeView>(brandId ? `/api/tree?brandId=${brandId}` : null, ["brain.updated", "ad.updated", "video.updated", "asset.created"]);
  const tree = useMemo(() => (data ? buildTree(data) : null), [data]);
  const [open, setOpen] = useState<Open>(null);

  if (!brand) return <EmptyState icon={<GitBranch className="size-5" />} title="Create a brand first" body="Use the brand menu at the top left." />;

  const counts = data
    ? { products: data.products.length, angles: data.angles.length, ads: data.ads.length, live: data.ads.filter((a) => a.status === "live" || a.status === "winner").length }
    : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label-caps mb-1">Tree map · {brand.name}</div>
          <h1 className="font-serif text-[40px] leading-none text-ink">
            Every product, angle and <span className="text-gradient italic">ad</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-3">Product → Angle → Ad. Click any box to open it. Drag to pan, scroll or pinch to zoom.</p>
        </div>
        {counts && (
          <div className="flex gap-2">
            <Stat n={counts.products} label="products" color={LEVEL_COLOR.product} />
            <Stat n={counts.angles} label="angles" color={LEVEL_COLOR.angle} />
            <Stat n={counts.ads} label="ads" color={LEVEL_COLOR.ad} />
            {counts.live > 0 && <Stat n={counts.live} label="live" color="#3b82f6" />}
          </div>
        )}
      </div>

      <div className="glass relative h-[calc(100dvh-230px)] min-h-[520px] overflow-hidden !rounded-[22px]">
        {loading && !data ? (
          <div className="flex h-full items-center justify-center">
            <Spinner className="size-6" />
          </div>
        ) : !tree || tree.nodes.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6">
            <EmptyState
              icon={<GitBranch className="size-5" />}
              title="Nothing to map yet"
              body="Add products and angles in the Brain. Ads you make or import appear under their angle."
              action={
                <Link href="/brain?section=product" className="text-sm font-medium text-violet-700 hover:underline">
                  Open the Brain
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <ReactFlow
              key={brandId}
              nodes={tree.nodes}
              edges={tree.edges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.12, maxZoom: 1, nodes: tree.focus.map((id) => ({ id })) }}
              minZoom={0.05}
              maxZoom={1.6}
              onlyRenderVisibleElements
              proOptions={{ hideAttribution: true }}
              nodesDraggable={false}
              nodesConnectable={false}
              elementsSelectable={false}
              onNodeClick={(_, n: Node<TreeNodeData>) => n.data.entityId && setOpen({ level: n.data.level, id: n.data.entityId })}
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#c7bcf0" />
              <Controls showInteractive={false} className="!overflow-hidden !rounded-xl !border !border-line !shadow-none" />
              <MiniMap
                pannable
                zoomable
                className="!overflow-hidden !rounded-xl !border !border-line !bg-white/80"
                nodeColor={(n) => LEVEL_COLOR[(n.data as TreeNodeData).level]}
                maskColor="rgba(246,245,250,0.7)"
              />
            </ReactFlow>
            <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-3 rounded-xl border border-line bg-white/85 px-3 py-2 text-[11.5px] backdrop-blur">
              {(["product", "angle", "ad"] as Level[]).map((l) => (
                <span key={l} className="flex items-center gap-1.5 text-ink-2 capitalize">
                  <span className="size-2 rounded-full" style={{ background: LEVEL_COLOR[l] }} />
                  {l}
                </span>
              ))}
              <span className="flex items-center gap-1.5 text-ink-3">
                <span className="h-2.5 w-4 rounded-[4px] border-[1.5px] border-dashed border-[#a2a2b0]" />
                idea, no file yet
              </span>
            </div>
          </>
        )}
      </div>

      {data && open?.level === "product" && <ProductPopup view={data} id={open.id} onClose={() => setOpen(null)} onOpen={setOpen} />}
      {data && open?.level === "angle" && <AnglePopup view={data} id={open.id} onClose={() => setOpen(null)} onOpen={setOpen} />}
      {data && open?.level === "ad" && <AdPopup view={data} id={open.id} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </div>
  );
}

function Stat({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <div className="glass flex items-baseline gap-1.5 !rounded-xl px-3 py-2">
      <span className="font-serif text-2xl leading-none text-ink">{n}</span>
      <span className="flex items-center gap-1 text-[12px] text-ink-3">
        <span className="size-1.5 rounded-full" style={{ background: color }} />
        {label}
      </span>
    </div>
  );
}

// ─── Popups ─────────────────────────────────────────────────────────────────
function PopupTitle({ level, title }: { level: Level; title: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: LEVEL_COLOR[level] }} />
      {title}
    </span>
  );
}
export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="mt-5 first:mt-1">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="label-caps">{title}</div>
        {right}
      </div>
      {children}
    </section>
  );
}
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-[13.5px]">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-3">{k}</dt>
          <dd className="min-w-0 text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
function List({ items }: { items?: unknown }) {
  const list = Array.isArray(items) ? items.map(String).filter(Boolean) : [];
  if (!list.length) return null;
  return (
    <ul className="flex list-disc flex-col gap-1 pl-5 text-[13.5px] text-ink-2 marker:text-violet-400">
      {list.map((x, i) => (
        <li key={i}>{x}</li>
      ))}
    </ul>
  );
}
function OutLink({ href, children }: { href: string; children?: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 truncate text-violet-700 hover:underline">
      <ExternalLink className="size-3.5 shrink-0" />
      <span className="truncate">{children ?? href.replace(/^https?:\/\/(www\.)?/, "")}</span>
    </a>
  );
}
function RowButton({ onClick, dot, title, sub, right }: { onClick: () => void; dot: string; title: string; sub?: string; right?: ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-xl border border-line bg-white/70 px-3 py-2.5 text-left transition hover:border-violet-300 hover:bg-white">
      <span className="size-2 shrink-0 rounded-full" style={{ background: dot }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-ink">{title}</span>
        {sub && <span className="block truncate text-[12px] text-ink-3">{sub}</span>}
      </span>
      {right}
    </button>
  );
}
const isSynthetic = (id: string) => id.startsWith("live:") || id.startsWith("none:");

function ProductPopup({ view, id, onClose, onOpen }: { view: TreeView; id: ID; onClose: () => void; onOpen: (o: Open) => void }) {
  const p = view.products.find((x) => x.id === id);
  if (!p) return null;
  const d = p.data as { price?: string; url?: string; imageAssetIds?: ID[]; benefits?: string[]; features?: string[]; objections?: string[]; proof?: string[] };
  const ads = view.ads.filter((a) => adProduct(a, view) === p.id);
  const angles = view.angles.filter((a) => angleProduct(a, view.products) === p.id || ads.some((x) => x.angleId === a.id));
  const images = (d.imageAssetIds ?? []).filter((x) => view.assets[x]);
  return (
    <Modal open onClose={onClose} width={860} title={<PopupTitle level="product" title={p.title} />} sub={`Product · ${angles.length} angles · ${ads.length} ads`}>
      {images.length > 0 && (
        <div className="mb-2 flex gap-3 overflow-x-auto pb-1">
          {images.map((a) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={a} src={assetUrl(a)} alt="" className="h-52 rounded-2xl border border-line bg-white object-contain" />
          ))}
        </div>
      )}
      <Section title="Product">
        <Facts rows={[["Price", d.price], ["Page", d.url ? <OutLink href={d.url} /> : null]]} />
        {p.body && <Prose text={p.body} className="mt-2" />}
      </Section>
      <div className="grid gap-x-6 md:grid-cols-2">
        {!!d.benefits?.length && (
          <Section title="Benefits">
            <List items={d.benefits} />
          </Section>
        )}
        {!!d.features?.length && (
          <Section title="Features">
            <List items={d.features} />
          </Section>
        )}
        {!!d.objections?.length && (
          <Section title="Objections">
            <List items={d.objections} />
          </Section>
        )}
        {!!d.proof?.length && (
          <Section title="Proof">
            <List items={d.proof} />
          </Section>
        )}
      </div>
      <Section title={`Angles (${angles.length})`}>
        <div className="grid gap-2 md:grid-cols-2">
          {angles.map((a) => (
            <RowButton
              key={a.id}
              dot={LEVEL_COLOR.angle}
              title={a.title}
              sub={`${view.ads.filter((x) => x.angleId === a.id).length} ads${(a.data as { status?: string }).status ? ` · ${(a.data as { status?: string }).status}` : ""}`}
              onClick={() => onOpen({ level: "angle", id: a.id })}
            />
          ))}
          {!angles.length && <p className="text-sm text-ink-3">No angles yet. Add them in the Brain.</p>}
        </div>
      </Section>
    </Modal>
  );
}

function AnglePopup({ view, id, onClose, onOpen }: { view: TreeView; id: string; onClose: () => void; onOpen: (o: Open) => void }) {
  const synthetic = isSynthetic(id);
  const angle: BrainItem | undefined = synthetic ? undefined : view.angles.find((x) => x.id === id);
  const productId = synthetic ? id.split(":").slice(1).join(":") : angle ? angleProduct(angle, view.products) : null;
  const ads = synthetic
    ? view.ads.filter((a) => adProduct(a, view) === productId && (!a.angleId || !view.angles.some((x) => x.id === a.angleId)) && (id.startsWith("live:") ? a.source === "meta" : a.source !== "meta"))
    : view.ads.filter((a) => a.angleId === id);
  const d = (angle?.data ?? {}) as { enemy?: string; promise?: string; status?: string; personaId?: ID };
  const title = angle?.title ?? (id.startsWith("live:") ? "Live on Meta" : "No angle yet");
  const product = view.products.find((p) => p.id === productId);
  return (
    <Modal open onClose={onClose} width={780} title={<PopupTitle level="angle" title={title} />} sub={["Angle", product?.title, `${ads.length} ads`].filter(Boolean).join(" · ")}>
      {angle ? (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="glass-inset p-3.5">
              <div className="label-caps mb-1">Enemy</div>
              <div className="text-[14px] text-ink">{d.enemy || "—"}</div>
            </div>
            <div className="glass-inset p-3.5">
              <div className="label-caps mb-1">Promise</div>
              <div className="text-[14px] text-ink">{d.promise || "—"}</div>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-[13px] text-ink-3">Status</span>
            <Badge tone={d.status === "winner" ? "green" : d.status === "dead" ? "red" : d.status === "testing" ? "blue" : "violet"}>{d.status ?? "idea"}</Badge>
          </div>
          {angle.body && (
            <Section title="Why it works">
              <Prose text={angle.body} />
            </Section>
          )}
        </>
      ) : (
        <p className="text-sm text-ink-3">
          {id.startsWith("live:") ? "Ads running on Meta right now that aren't tied to one of the Brain's angles yet." : "Ads for this product that haven't been given an angle yet."}
        </p>
      )}
      <Section title={`Ads (${ads.length})`}>
        <div className="flex flex-col gap-2">
          {ads.map((a) => (
            <RowButton
              key={a.id}
              dot={view.assets[a.assetId ?? ""] ? LEVEL_COLOR.ad : "#a2a2b0"}
              title={a.title}
              sub={[a.format, a.hook].filter(Boolean).join(" · ")}
              right={<Badge tone={a.status === "live" || a.status === "winner" ? "green" : a.status === "idea" ? "neutral" : "violet"}>{statusLabel(a.status)}</Badge>}
              onClick={() => onOpen({ level: "ad", id: a.id })}
            />
          ))}
          {!ads.length && <p className="text-sm text-ink-3">No ads under this angle yet.</p>}
        </div>
      </Section>
    </Modal>
  );
}

const METRICS: { key: keyof NonNullable<TreeAd["metrics"]>; label: string; fmt: (n: number) => string }[] = [
  { key: "spend", label: "Spend", fmt: (n) => `$${Math.round(n).toLocaleString("en-US")}` },
  { key: "impressions", label: "Impressions", fmt: (n) => n.toLocaleString("en-US") },
  { key: "ctr", label: "CTR", fmt: (n) => `${n.toFixed(2)}%` },
  { key: "cpa", label: "CPA", fmt: (n) => `$${n.toFixed(2)}` },
  { key: "roas", label: "ROAS", fmt: (n) => n.toFixed(2) },
];

function AdPopup({ view, id, onClose, onOpen }: { view: TreeView; id: ID; onClose: () => void; onOpen: (o: Open) => void }) {
  const ad = view.ads.find((a) => a.id === id);
  const translations = useMemo(() => {
    const t = (ad?.data as { translations?: { language: string; hook?: string; script?: string }[] } | undefined)?.translations;
    return Array.isArray(t) ? t : [];
  }, [ad]);
  const [lang, setLang] = useState<string>("");
  if (!ad) return null;
  const asset = ad.assetId ? view.assets[ad.assetId] : null;
  const angle = view.angles.find((a) => a.id === ad.angleId);
  const product = view.products.find((p) => p.id === adProduct(ad, view));
  const tr = translations.find((t) => t.language === lang);
  const hook = tr?.hook ?? ad.hook;
  const script = tr?.script ?? ad.script;
  const ref = ad.reference;
  return (
    <Modal
      open
      onClose={onClose}
      width={980}
      title={<PopupTitle level="ad" title={ad.title} />}
      sub={["Ad", product?.title, angle?.title, ad.format].filter(Boolean).join(" · ")}
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
        <div>
          {asset?.kind === "video" ? (
            <video src={assetUrl(asset.id)} poster={assetThumbUrl(asset.id)} controls playsInline className="w-full rounded-2xl border border-line bg-ink" />
          ) : asset?.kind === "image" ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetUrl(asset.id)} alt="" className="w-full rounded-2xl border border-line bg-white object-contain" />
          ) : (
            <div className="flex aspect-[9/16] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-2 bg-white/50 p-6 text-center">
              <span className="font-serif text-2xl text-ink">No creative yet</span>
              <span className="text-[13px] text-ink-3">This ad is an idea. The script and hook are ready to produce.</span>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone={ad.status === "live" || ad.status === "winner" ? "green" : ad.status === "idea" ? "neutral" : "violet"}>{statusLabel(ad.status)}</Badge>
            <Badge tone="blue">{ad.source === "meta" ? "Live on Meta" : ad.source === "phantom" ? "Made in Phantom" : ad.source === "idea" ? "Idea" : "Added by hand"}</Badge>
            {ad.format && <Badge>{ad.format}</Badge>}
          </div>
        </div>
        <div className="min-w-0">
          <Section title="Performance" right={!view.metaConnected && <MetaLink />}>
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-5">
              {METRICS.map((m) => {
                const v = ad.metrics?.[m.key];
                return (
                  <div key={m.key} className="glass-inset px-3 py-2">
                    <div className="text-[11px] text-ink-3">{m.label}</div>
                    {typeof v === "number" ? (
                      <div className="font-serif text-xl text-ink">{m.fmt(v)}</div>
                    ) : (
                      <div className="mt-0.5 text-[11.5px] leading-tight text-ink-4">{view.metaConnected ? "No data yet" : "Connect Meta to see"}</div>
                    )}
                  </div>
                );
              })}
            </div>
            {(ad.startDate || ad.daysRunning != null || ad.libraryUrl) && (
              <div className="mt-3">
                <Facts
                  rows={[
                    ["Started", ad.startDate],
                    ["Running", ad.daysRunning != null ? `${ad.daysRunning} days` : null],
                    ["Ad link", ad.libraryUrl ? <OutLink href={ad.libraryUrl}>Open in Ad Library</OutLink> : null],
                  ]}
                />
              </div>
            )}
          </Section>
          {hook && (
            <Section
              title="Hook"
              right={
                translations.length > 0 && (
                  <div className="inline-flex rounded-lg bg-ink/[0.05] p-0.5">
                    {["", ...translations.map((t) => t.language)].map((l) => (
                      <button
                        key={l || "default"}
                        onClick={() => setLang(l)}
                        className={cx("h-6 rounded-md px-2 text-[11.5px] font-medium", lang === l ? "bg-white text-ink shadow-sm" : "text-ink-3 hover:text-ink")}
                      >
                        {l || "English"}
                      </button>
                    ))}
                  </div>
                )
              }
            >
              <div className="font-serif text-[22px] leading-snug text-ink">“{hook}”</div>
            </Section>
          )}
          {ad.outline && (
            <Section title="Outline">
              <Prose text={ad.outline} />
            </Section>
          )}
          {script && (
            <Section title="Script">
              <div className="glass-inset max-h-72 overflow-y-auto p-3.5">
                <Prose text={script} className="text-ink-2" />
              </div>
            </Section>
          )}
          {ref && (ref.url || ref.brand || ref.why) && (
            <Section title="Reference ad">
              <div className="flex gap-3">
                {ref.screenshotPath && (
                  <a href={ref.url || fileUrl(ref.screenshotPath)} target="_blank" rel="noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fileUrl(ref.screenshotPath)} alt="" className="h-36 w-24 rounded-xl border border-line object-cover" />
                  </a>
                )}
                <div className="min-w-0 text-[13.5px]">
                  {ref.brand && <div className="font-medium text-ink">{ref.brand}</div>}
                  {ref.why && <p className="mt-0.5 text-ink-3">{ref.why}</p>}
                  {ref.url && (
                    <div className="mt-1.5">
                      <OutLink href={ref.url}>Open the reference</OutLink>
                    </div>
                  )}
                </div>
              </div>
            </Section>
          )}
          {angle && (
            <Section title="Angle">
              <RowButton dot={LEVEL_COLOR.angle} title={angle.title} sub={(angle.data as { promise?: string }).promise} onClick={() => onOpen({ level: "angle", id: angle.id })} />
            </Section>
          )}
          {ad.kind === "video" && (
            <div className="mt-4">
              <Link href={`/create?video=${ad.id}`} className="text-sm font-medium text-violet-700 hover:underline">
                Open this video on the Create board
              </Link>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function MetaLink() {
  return (
    <Link href="/brain?section=insight" className="inline-flex items-center gap-1 text-[12px] font-medium text-violet-700 hover:underline">
      <Plug className="size-3" />
      Connect Meta
    </Link>
  );
}
