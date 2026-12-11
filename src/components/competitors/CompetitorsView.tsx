"use client";
// Competitors: who we watch, the ads they keep running, and what that says about what works.
// Long-running ads come first everywhere: an ad a brand keeps paying for is an ad that's working.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, ExternalLink, Film, Globe, Plus, Swords } from "lucide-react";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Prose, Spinner, Textarea, cx, useToast } from "@/components/ui";
import { api, fileUrl, useApi, useStudio } from "@/lib/client";
import type { BrainItem, CompetitorAd, CompetitorData, CompetitorsView as View } from "@/lib/types";

type Competitor = View["competitors"][number];
const LONG_RUNNING = 30; // days

export function CompetitorsView() {
  const { brand, brandId } = useStudio();
  const { data, loading } = useApi<View>(brandId ? `/api/competitors?brandId=${brandId}` : null, ["brain.updated", "ad.updated"]);
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get("c") ?? "overview";
  const setTab = (t: string) => router.replace(t === "overview" ? "/competitors" : `/competitors?c=${t}`, { scroll: false });
  const [openAd, setOpenAd] = useState<(CompetitorAd & { competitor: string }) | null>(null);

  if (!brand) return <EmptyState icon={<Swords className="size-5" />} title="Create a brand first" body="Use the brand menu at the top left." />;

  const current = data?.competitors.find((c) => c.id === tab) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="label-caps mb-1">Competitors · {brand.name}</div>
          <h1 className="font-serif text-[40px] leading-none text-ink">
            What&apos;s working for <span className="text-gradient italic">them</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-3">
            The brands we watch and the ads they keep paying for. The longer an ad runs, the more likely it&apos;s working, so long-running ads come first.
          </p>
        </div>
        <Link href="/brain?section=competitor">
          <Button icon={<Plus className="size-4" />}>Add a competitor</Button>
        </Link>
      </div>

      {loading && !data ? (
        <div className="flex h-60 items-center justify-center">
          <Spinner className="size-6" />
        </div>
      ) : !data || data.competitors.length === 0 ? (
        <EmptyState
          icon={<Swords className="size-5" />}
          title="No competitors yet"
          body="Add the brands you compete with in the Brain. Then pull their ads from the Meta Ad Library, or add the ads you've seen by hand."
          action={
            <Link href="/brain?section=competitor">
              <Button variant="primary" icon={<Plus className="size-4" />}>
                Add a competitor
              </Button>
            </Link>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {[{ id: "overview", title: "Overview", n: data.summary.ads }, ...data.competitors.map((c) => ({ id: c.id, title: c.title, n: c.ads.length }))].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cx(
                  "flex h-9 items-center gap-2 rounded-xl px-3.5 text-[13.5px] font-medium transition",
                  tab === t.id || (t.id === "overview" && !current) ? "bg-white text-ink shadow-[0_1px_3px_rgb(18_18_22/0.08),0_0_0_1px_rgb(18_18_22/0.04)]" : "text-ink-3 hover:bg-white/60 hover:text-ink",
                )}
              >
                {t.title}
                <span className="rounded-md bg-ink/5 px-1.5 text-[11px] text-ink-3">{t.n}</span>
              </button>
            ))}
          </div>
          {current ? (
            <CompetitorPanel c={current} onOpenAd={(a) => setOpenAd({ ...a, competitor: current.title })} />
          ) : (
            <Overview data={data} onOpen={setTab} onOpenAd={setOpenAd} />
          )}
        </>
      )}

      {openAd && <AdModal ad={openAd} onClose={() => setOpenAd(null)} />}
    </div>
  );
}

// ─── Overview ───────────────────────────────────────────────────────────────
function Bars({ rows }: { rows: { label: string; n: number; onClick?: () => void }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <button key={r.label} onClick={r.onClick} disabled={!r.onClick} className="group grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3 text-left">
          <span className="truncate text-[13px] text-ink-2 group-enabled:group-hover:text-violet-700">{r.label}</span>
          <span className="h-2 overflow-hidden rounded-full bg-violet-100">
            <span className="block h-full rounded-full bg-gradient-to-r from-violet-400 to-violet-600" style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
          <span className="text-right text-[12.5px] font-medium text-ink tabular-nums">{r.n}</span>
        </button>
      ))}
    </div>
  );
}

function Overview({ data, onOpen, onOpenAd }: { data: View; onOpen: (id: string) => void; onOpenAd: (a: CompetitorAd & { competitor: string }) => void }) {
  const s = data.summary;
  const long = data.competitors.flatMap((c) => c.ads).filter((a) => (a.daysRunning ?? 0) >= LONG_RUNNING).length;
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi n={s.competitors} label="competitors watched" />
        <Kpi n={s.ads} label="ads collected" />
        <Kpi n={long} label={`running ${LONG_RUNNING}+ days`} hint="likely winners" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="label-caps mb-3">Ads per competitor</div>
          <Bars rows={data.competitors.map((c) => ({ label: c.title, n: c.ads.length, onClick: () => onOpen(c.id) }))} />
        </Card>
        <Card className="p-5">
          <div className="label-caps mb-3">Formats they run (grouped)</div>
          {s.formats.length ? <Bars rows={s.formats.map((f) => ({ label: f.format, n: f.count }))} /> : <p className="text-sm text-ink-3">No ads collected yet.</p>}
        </Card>
      </div>
      {s.longestRunning.length > 0 && (
        <div>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-serif text-[26px] text-ink">Longest-running ads</h2>
            <span className="text-[12.5px] text-ink-3">What they keep paying for</span>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {s.longestRunning.map((a) => (
              <AdCard key={a.id} ad={a} competitor={a.competitor} onClick={() => onOpenAd(a)} />
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {data.competitors.map((c) => (
          <CompetitorCard key={c.id} c={c} onOpen={() => onOpen(c.id)} />
        ))}
      </div>
    </div>
  );
}

function Kpi({ n, label, hint }: { n: number; label: string; hint?: string }) {
  return (
    <Card className="flex items-baseline gap-2 px-5 py-4">
      <span className="font-serif text-[40px] leading-none text-ink">{n}</span>
      <span className="text-[13px] text-ink-3">
        {label}
        {hint && <span className="block text-[11.5px] text-violet-700">{hint}</span>}
      </span>
    </Card>
  );
}

function CompetitorCard({ c, onOpen }: { c: Competitor; onOpen: () => void }) {
  const d = c.data as CompetitorData;
  const top = c.ads[0];
  return (
    <Card className="cursor-pointer p-4 transition hover:shadow-[var(--shadow-glass-lg)]" onClick={onOpen}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[16px] font-medium text-ink">{c.title}</h3>
            {d.country && <Badge>{d.country}</Badge>}
          </div>
          {d.url && <div className="truncate text-[12.5px] text-ink-3">{d.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</div>}
        </div>
        <Badge tone="violet">{c.ads.length} ads</Badge>
      </div>
      {c.body && <p className="mt-2 line-clamp-2 text-[13px] text-ink-3">{c.body.replace(/[*#_]/g, "")}</p>}
      {top && (
        <div className="mt-3 text-[12.5px] text-ink-3">
          Longest running: <span className="text-ink">{top.daysRunning != null ? `${top.daysRunning} days` : "—"}</span>
          {top.format && ` · ${top.format}`}
        </div>
      )}
    </Card>
  );
}

// ─── One competitor ─────────────────────────────────────────────────────────
function CompetitorPanel({ c, onOpenAd }: { c: Competitor; onOpenAd: (a: CompetitorAd) => void }) {
  const d = c.data as CompetitorData;
  const { push } = useToast();
  const [pulling, setPulling] = useState(false);
  const [adding, setAdding] = useState(false);
  const formats = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of c.ads) m.set(a.format || "Unknown", (m.get(a.format || "Unknown") ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [c.ads]);
  const pull = async () => {
    setPulling(true);
    try {
      await api("/api/brain/jobs", { method: "POST", body: { kind: "brain.adlibrary", brandId: c.brandId, payload: { query: d.adLibraryUrl || c.title, competitorId: c.id } } });
      push({ title: `Pulling ${c.title}'s ads`, body: "The agent saves them here as it finds them.", tone: "success" });
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    } finally {
      setPulling(false);
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-[30px] leading-tight text-ink">{c.title}</h2>
              {d.country && <Badge>{d.country}</Badge>}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
              {d.url && (
                <a href={d.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline">
                  <Globe className="size-3.5" />
                  {d.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </a>
              )}
              {d.adLibraryUrl && (
                <a href={d.adLibraryUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline">
                  <ExternalLink className="size-3.5" />
                  Meta Ad Library
                </a>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ai" icon={<Download className="size-4" />} loading={pulling} onClick={pull}>
              Pull their ads
            </Button>
            <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
              Add an ad
            </Button>
          </div>
        </div>
        <div className="mt-4 grid gap-5 lg:grid-cols-[1fr_280px]">
          <div>
            {c.body && <Prose text={c.body} />}
            {!!d.notes?.length && (
              <ul className="mt-3 flex list-disc flex-col gap-1 pl-5 text-[13.5px] text-ink-2 marker:text-violet-400">
                {d.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
          </div>
          {formats.length > 0 && (
            <div className="glass-inset p-3.5">
              <div className="label-caps mb-2">Formats</div>
              <Bars rows={formats.map(([label, n]) => ({ label, n }))} />
            </div>
          )}
        </div>
      </Card>
      {c.ads.length ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {c.ads.map((a) => (
            <AdCard key={a.id} ad={a} onClick={() => onOpenAd(a)} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Film className="size-5" />}
          title="No ads collected yet"
          body="Pull their ads from the Meta Ad Library, or add the ones you've seen by hand."
          action={
            <div className="flex gap-2">
              <Button variant="ai" icon={<Download className="size-4" />} loading={pulling} onClick={pull}>
                Pull their ads
              </Button>
              <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
                Add manually
              </Button>
            </div>
          }
        />
      )}
      {adding && <AddAdModal competitor={c} onClose={() => setAdding(false)} />}
    </div>
  );
}

function AdThumb({ ad, className }: { ad: CompetitorAd; className?: string }) {
  if (ad.screenshotPath)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={fileUrl(ad.screenshotPath)} alt="" className={cx("object-cover object-center", className)} />;
  if (ad.videoPath) return <video src={`${fileUrl(ad.videoPath)}#t=0.1`} muted playsInline preload="metadata" className={cx("object-cover", className)} />;
  return (
    <div className={cx("flex items-center justify-center bg-gradient-to-br from-violet-100 to-white p-4 text-center font-serif text-[17px] leading-snug text-ink-2", className)}>
      {ad.hook ? `“${ad.hook}”` : "No preview"}
    </div>
  );
}

function AdCard({ ad, competitor, onClick }: { ad: CompetitorAd; competitor?: string; onClick: () => void }) {
  const long = (ad.daysRunning ?? 0) >= LONG_RUNNING;
  return (
    <button onClick={onClick} className="glass group flex flex-col overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-glass-lg)]">
      <div className="relative">
        <AdThumb ad={ad} className="aspect-[4/5] w-full" />
        {ad.daysRunning != null && (
          <span className={cx("absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-semibold backdrop-blur", long ? "bg-violet-600/90 text-white" : "bg-white/85 text-ink-2")}>
            {ad.daysRunning} days
          </span>
        )}
        {ad.videoPath && (
          <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-ink/70 text-white">
            <Film className="size-3" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        {competitor && <div className="text-[11px] font-medium text-violet-700">{competitor}</div>}
        {ad.hook && <div className="line-clamp-2 text-[13px] leading-snug font-medium text-ink">{ad.hook}</div>}
        <div className="mt-auto flex flex-wrap items-center gap-1 pt-1 text-[11px] text-ink-3">
          {ad.format && <Badge>{ad.format}</Badge>}
          {ad.startDate && <span>since {ad.startDate}</span>}
        </div>
      </div>
    </button>
  );
}

function AdModal({ ad, onClose }: { ad: CompetitorAd & { competitor: string }; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} width={900} title={ad.competitor} sub={[ad.format, ad.daysRunning != null ? `${ad.daysRunning} days running` : null].filter(Boolean).join(" · ")}>
      <div className="grid gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
        <div>
          {ad.videoPath ? (
            <video src={fileUrl(ad.videoPath)} poster={ad.screenshotPath ? fileUrl(ad.screenshotPath) : undefined} controls playsInline className="w-full rounded-2xl border border-line bg-ink" />
          ) : (
            <AdThumb ad={ad} className="w-full rounded-2xl border border-line" />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {ad.hook && (
            <div>
              <div className="label-caps mb-1">Hook</div>
              <div className="font-serif text-[22px] leading-snug text-ink">“{ad.hook}”</div>
            </div>
          )}
          {ad.copy && (
            <div>
              <div className="label-caps mb-1">Ad copy</div>
              <div className="glass-inset max-h-60 overflow-y-auto p-3.5">
                <Prose text={ad.copy} className="text-ink-2" />
              </div>
            </div>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-[13.5px]">
            {(
              [
                ["Started", ad.startDate],
                ["Running", ad.daysRunning != null ? `${ad.daysRunning} days${ad.active ? "" : " (stopped)"}` : null],
                ["Format", ad.format],
                ["Platforms", ad.platforms.join(", ")],
              ] as [string, string | null][]
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="text-ink capitalize">{v}</dd>
                </div>
              ))}
          </dl>
          {ad.notes && <Prose text={ad.notes} />}
          {ad.libraryUrl && (
            <a href={ad.libraryUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-700 hover:underline">
              <ExternalLink className="size-4" />
              Open in the Ad Library
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}

function AddAdModal({ competitor, onClose }: { competitor: BrainItem; onClose: () => void }) {
  const { push } = useToast();
  const [f, setF] = useState({ libraryUrl: "", hook: "", format: "", startDate: "", copy: "", platforms: "facebook, instagram" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const save = async () => {
    setBusy(true);
    try {
      await api("/api/competitors/ads", {
        method: "POST",
        body: { ...f, competitorId: competitor.id, platforms: f.platforms.split(",").map((s) => s.trim()).filter(Boolean) },
      });
      onClose();
    } catch (e) {
      push({ title: "Couldn't save", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`Add an ad from ${competitor.title}`}
      sub="Paste what you saw. The start date tells us how long it has been running."
      width={600}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={!f.hook.trim() && !f.libraryUrl.trim()} onClick={save}>
            Save ad
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <Field label="Ad link">
          <Input value={f.libraryUrl} onChange={set("libraryUrl")} placeholder="https://www.facebook.com/ads/library/?id=…" />
        </Field>
        <Field label="Hook (first line or headline)">
          <Input value={f.hook} onChange={set("hook")} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Format">
            <Input value={f.format} onChange={set("format")} placeholder="UGC talking head" />
          </Field>
          <Field label="Started running">
            <Input type="date" value={f.startDate} onChange={set("startDate")} />
          </Field>
        </div>
        <Field label="Platforms" hint="Comma separated">
          <Input value={f.platforms} onChange={set("platforms")} />
        </Field>
        <Field label="Ad copy">
          <Textarea value={f.copy} onChange={set("copy")} rows={4} />
        </Field>
      </div>
    </Modal>
  );
}
