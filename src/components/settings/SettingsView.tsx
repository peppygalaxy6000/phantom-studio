"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CircleDollarSign,
  ExternalLink,
  FolderOpen,
  Info,
  KeyRound,
  Layers,
  Plus,
  RefreshCw,
  Terminal,
  Trash2,
  Check,
  Pencil,
} from "lucide-react";
import { Badge, Button, Card, cx, Field, IconButton, Input, Select, useConfirm, useToast } from "@/components/ui";
import { api, useApi, useLive, useStudio } from "@/lib/client";
import type { AgentCli, Brand, CostEntry } from "@/lib/types";
import { AgentPicker } from "./AgentPicker";
import { ProviderKeys } from "./ProviderKeys";
import { PHANTOM_SITE_URL } from "@/lib/constants";

const SECTIONS = [
  { id: "agent", label: "Agent", icon: Terminal },
  { id: "keys", label: "Generation keys", icon: KeyRound },
  { id: "brands", label: "Brands", icon: Building2 },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "jobs", label: "Background jobs", icon: Layers },
  { id: "data", label: "Data folder", icon: FolderOpen },
  { id: "spend", label: "Spend", icon: CircleDollarSign },
  { id: "about", label: "About", icon: Info },
];

export function SettingsView() {
  const [active, setActive] = useState("agent");
  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-90px 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  return (
    <div>
      <h1 className="font-serif text-[40px] leading-none tracking-tight">Settings</h1>
      <p className="mt-2 mb-6 text-sm text-ink-3">Your agent, keys and brands. Everything is stored on this computer.</p>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="glass h-fit p-2 lg:sticky lg:top-24">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              onClick={() => setActive(s.id)}
              className={cx(
                "flex h-9 items-center gap-2.5 rounded-xl px-3 text-sm transition",
                active === s.id ? "bg-white font-medium text-ink shadow-sm" : "text-ink-2 hover:bg-white/60",
              )}
            >
              <s.icon className={cx("size-4", active === s.id ? "text-violet-600" : "text-ink-4")} />
              {s.label}
            </a>
          ))}
        </nav>
        <div className="flex min-w-0 flex-col gap-5">
          <AgentSection />
          <Section id="keys" title="Generation keys" sub="Image, video and voice providers. Add as many as you like; each job uses the key that can do it.">
            <ProviderKeys />
          </Section>
          <BrandsSection />
          <NotificationsSection />
          <JobsSection />
          <DataSection />
          <SpendSection />
          <AboutSection />
        </div>
      </div>
    </div>
  );
}

function Section({ id, title, sub, children }: { id: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-24 p-6">
      <h2 className="font-serif text-[26px] leading-tight">{title}</h2>
      {sub && <p className="mt-1 mb-5 text-sm text-ink-3">{sub}</p>}
      {!sub && <div className="mb-4" />}
      {children}
    </Card>
  );
}

function AgentSection() {
  const { settings, reload } = useStudio();
  const [model, setModel] = useState("");
  const { push } = useToast();
  const [syncedModel, setSyncedModel] = useState<string | null | undefined>(undefined);
  if (settings?.agentModel !== syncedModel) {
    setSyncedModel(settings?.agentModel);
    setModel(settings?.agentModel ?? "");
  }
  const set = async (patch: { agentCli?: AgentCli; agentModel?: string | null }) => {
    try {
      await api("/api/settings", { method: "PATCH", body: patch });
      await reload();
      push({ title: "Saved", tone: "success" });
    } catch (e) {
      push({ title: "Couldn't save", body: (e as Error).message, tone: "error" });
    }
  };
  return (
    <Section id="agent" title="Agent" sub="The coding agent that writes scripts, storyboards and edits, and runs the whole pipeline.">
      <AgentPicker value={settings?.agentCli ?? null} onChange={(c) => set({ agentCli: c })} />
      <div className="mt-4 flex items-end gap-2">
        <Field label="Model (optional)" hint="Passed to your CLI's model flag. Leave empty to use its default." className="flex-1">
          <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. opus, sonnet, gpt-5" />
        </Field>
        <Button disabled={model === (settings?.agentModel ?? "")} onClick={() => set({ agentModel: model.trim() || null })}>
          Save model
        </Button>
      </div>
    </Section>
  );
}

function BrandsSection() {
  const { brands, brand: active, setBrand, reload } = useStudio();
  const { confirm, dialog } = useConfirm();
  const { push } = useToast();
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [site, setSite] = useState("");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");

  const save = async (b: Brand) => {
    try {
      await api(`/api/brands/${b.id}`, { method: "PATCH", body: { name: name.trim() || b.name, website: site.trim() || null } });
      setEditing(null);
      reload();
    } catch (e) {
      push({ title: "Couldn't save", body: (e as Error).message, tone: "error" });
    }
  };
  const del = async (b: Brand) => {
    if (!(await confirm(`Delete ${b.name}?`, "Its Brain, videos and Library files are deleted from this computer. This can't be undone."))) return;
    try {
      await api(`/api/brands/${b.id}`, { method: "DELETE" });
      push({ title: "Brand deleted", body: b.name });
      reload();
    } catch (e) {
      push({ title: "Couldn't delete", body: (e as Error).message, tone: "error" });
    }
  };
  const add = async () => {
    try {
      const b = await api<Brand>("/api/brands", { method: "POST", body: { name: newName.trim() } });
      await setBrand(b.id);
      await reload();
      setAdding(false);
      setNewName("");
    } catch (e) {
      push({ title: "Couldn't add brand", body: (e as Error).message, tone: "error" });
    }
  };

  return (
    <Section id="brands" title="Brands" sub="Each brand has its own Brain, Create board and Library.">
      {dialog}
      <div className="flex flex-col gap-2">
        {brands.map((b) => (
          <div key={b.id} className="glass-inset flex flex-wrap items-center gap-3 bg-white/60 px-4 py-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-400 to-violet-700 text-xs font-bold text-white">
              {b.name.slice(0, 1).toUpperCase()}
            </span>
            {editing === b.id ? (
              <div className="flex flex-1 flex-wrap gap-2">
                <Input className="w-48" value={name} onChange={(e) => setName(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Enter" && save(b)} />
                <Input className="min-w-48 flex-1" value={site} onChange={(e) => setSite(e.target.value)} placeholder="Website" />
                <Button size="sm" variant="primary" onClick={() => save(b)}>
                  Save
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                  Cancel
                </Button>
              </div>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {b.name} {active?.id === b.id && <Badge tone="violet">Active</Badge>}
                  </div>
                  <div className="truncate text-xs text-ink-3">{b.website ?? "No website"}</div>
                </div>
                {active?.id !== b.id && (
                  <Button size="sm" onClick={() => setBrand(b.id)}>
                    Switch to
                  </Button>
                )}
                <IconButton
                  label="Rename"
                  onClick={() => {
                    setEditing(b.id);
                    setName(b.name);
                    setSite(b.website ?? "");
                  }}
                >
                  <Pencil className="size-4" />
                </IconButton>
                <IconButton label="Delete brand" onClick={() => del(b)}>
                  <Trash2 className="size-4" />
                </IconButton>
              </>
            )}
          </div>
        ))}
        {adding ? (
          <div className="flex gap-2">
            <Input autoFocus placeholder="Brand name" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && newName.trim() && add()} />
            <Button variant="primary" disabled={!newName.trim()} onClick={add}>
              Add
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <div>
            <Button size="sm" icon={<Plus className="size-3.5" />} onClick={() => setAdding(true)}>
              New brand
            </Button>
          </div>
        )}
      </div>
    </Section>
  );
}

function NotificationsSection() {
  const { settings, reload } = useStudio();
  const { push } = useToast();
  const livePerm = useSyncExternalStore(
    () => () => {},
    () => (typeof Notification !== "undefined" ? Notification.permission : "unsupported"),
    () => "default",
  );
  const [askedPerm, setPerm] = useState<string | null>(null);
  const perm = askedPerm ?? livePerm;
  const on = settings?.notifications !== false;
  const toggle = async () => {
    await api("/api/settings", { method: "PATCH", body: { notifications: !on } });
    reload();
  };
  const testIt = async () => {
    push({ title: "Storyboard ready for review", body: "This is a test notification.", tone: "attention" });
    if (typeof Notification === "undefined") return;
    let p = Notification.permission;
    if (p === "default") p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") new Notification("Phantom Studio · Test", { body: "Desktop notifications work.", icon: "/phantom-mark.svg" });
  };
  return (
    <Section id="notifications" title="Notifications" sub="Get told when a storyboard is ready to review and when a video is finished.">
      <div className="flex flex-col gap-3">
        <label className="glass-inset flex cursor-pointer items-center gap-3 bg-white/60 px-4 py-3">
          <Toggle on={on} onClick={toggle} />
          <div className="flex-1">
            <div className="text-sm font-medium">Desktop notifications</div>
            <div className="text-xs text-ink-3">
              {perm === "denied"
                ? "Your browser blocks notifications for this page. Allow them in the browser's site settings."
                : perm === "granted"
                  ? "Allowed by your browser."
                  : "Your browser will ask for permission the first time."}
            </div>
          </div>
        </label>
        <div>
          <Button size="sm" icon={<Bell className="size-3.5" />} onClick={testIt}>
            Send test notification
          </Button>
        </div>
      </div>
    </Section>
  );
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
      className={cx("relative h-6 w-10 shrink-0 rounded-full transition", on ? "bg-violet-600" : "bg-ink/15")}
    >
      <span className={cx("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
    </button>
  );
}

function JobsSection() {
  const { settings, reload } = useStudio();
  const set = async (n: number) => {
    await api("/api/settings", { method: "PATCH", body: { maxParallelJobs: n } });
    reload();
  };
  return (
    <Section id="jobs" title="Background jobs" sub="How many agent jobs run at once. More is faster but uses more of your agent plan and provider rate limits.">
      <Field label="Jobs at the same time" className="max-w-xs">
        <Select value={settings?.maxParallelJobs ?? 3} onChange={(e) => set(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6, 8].map((n) => (
            <option key={n} value={n}>
              {n}
              {n === 3 ? " (recommended)" : ""}
            </option>
          ))}
        </Select>
      </Field>
    </Section>
  );
}

interface Info {
  home: string;
  version: string;
  repoUrl: string;
  platform: string;
}

function DataSection() {
  const { data } = useApi<Info>("/api/setup/info");
  const { push } = useToast();
  const open = async () => {
    try {
      await api("/api/setup/open-folder", { method: "POST" });
    } catch (e) {
      push({ title: "Couldn't open the folder", body: (e as Error).message, tone: "error" });
    }
  };
  return (
    <Section id="data" title="Data folder" sub="Your database, brands, uploads and finished videos. Back it up like any folder.">
      <div className="flex flex-wrap items-center gap-2">
        <code className="glass-inset flex-1 truncate px-3 py-2 font-mono text-[13px] text-ink-2">{data?.home ?? "…"}</code>
        <Button icon={<FolderOpen className="size-4" />} onClick={open}>
          Open folder
        </Button>
      </div>
      <p className="mt-2 text-xs text-ink-4">To move it, set PHANTOM_HOME before starting Phantom Studio.</p>
    </Section>
  );
}

function SpendSection() {
  const { brandId, brands } = useStudio();
  const [scope, setScope] = useState<string>("brand");
  const [now] = useState(() => Date.now());
  const [all, setAll] = useState<{ key: string; entries: CostEntry[] } | null>(null);
  const [allErr, setAllErr] = useState<string | null>(null);
  const one = useApi<{ entries?: CostEntry[] }>(scope === "brand" && brandId ? `/api/costs?brandId=${brandId}` : null, ["cost.added"]);
  const allKey = brands.map((b) => b.id).join(",");
  useLive(["cost.added"], () => setAll(null));
  useEffect(() => {
    if (scope !== "all" || (all && all.key === allKey)) return;
    let live = true;
    Promise.all(brands.map((b) => api<{ entries?: CostEntry[] }>(`/api/costs?brandId=${b.id}`)))
      .then((rs) => live && setAll({ key: allKey, entries: rs.flatMap((r) => r.entries ?? []).sort((a, b) => b.createdAt - a.createdAt) }))
      .catch((e) => live && setAllErr((e as Error).message));
    return () => {
      live = false;
    };
  }, [scope, all, allKey, brands]);
  const data = scope === "all" ? all : one.data;
  const error = scope === "all" ? allErr : one.error;
  const entries: CostEntry[] = useMemo(() => data?.entries ?? [], [data]);
  const usd = entries.reduce((s, e) => s + (e.usd ?? 0), 0);
  const credits = entries.reduce((s, e) => s + (e.credits ?? 0), 0);
  const month = entries.filter((e) => e.createdAt > now - 30 * 86400000).reduce((s, e) => s + (e.usd ?? 0), 0);
  const byModel = Object.entries(
    entries.reduce<Record<string, number>>((m, e) => ((m[e.model] = (m[e.model] ?? 0) + (e.usd ?? 0)), m), {}),
  ).sort((a, b) => b[1] - a[1]);
  const brandName = (id: string | null) => brands.find((b) => b.id === id)?.name ?? "—";

  return (
    <Section id="spend" title="Spend" sub="What generation has cost on your keys, as reported by each provider.">
      <div className="mb-4 flex items-center justify-between">
        <div className="w-48">
          <Select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="brand">This brand</option>
            <option value="all">All brands</option>
          </Select>
        </div>
      </div>
      {error && !data ? (
        <p className="text-sm text-ink-3">Spend isn&apos;t available yet ({error}).</p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label="Total" value={`$${usd.toFixed(2)}`} />
            <Stat label="Last 30 days" value={`$${month.toFixed(2)}`} />
            <Stat label="Credits used" value={credits ? credits.toLocaleString() : "—"} />
          </div>
          {byModel.length > 0 && (
            <div className="mt-4 flex flex-col gap-1.5">
              {byModel.slice(0, 6).map(([m, v]) => (
                <div key={m} className="flex items-center gap-3 text-sm">
                  <span className="w-48 truncate text-ink-2">{m}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/[0.05]">
                    <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-violet-600" style={{ width: `${usd ? (v / usd) * 100 : 0}%` }} />
                  </div>
                  <span className="w-16 text-right font-mono text-xs text-ink-3">${v.toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-5 overflow-hidden rounded-xl border border-line">
            <table className="w-full text-[13px]">
              <thead className="bg-ink/[0.03] text-left text-ink-3">
                <tr>
                  <th className="px-3 py-2 font-medium">When</th>
                  {scope === "all" && <th className="px-3 py-2 font-medium">Brand</th>}
                  <th className="px-3 py-2 font-medium">What</th>
                  <th className="px-3 py-2 font-medium">Model</th>
                  <th className="px-3 py-2 text-right font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {entries.slice(0, 25).map((e) => (
                  <tr key={e.id} className="border-t border-line">
                    <td className="px-3 py-2 whitespace-nowrap text-ink-3">{new Date(e.createdAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</td>
                    {scope === "all" && <td className="px-3 py-2 text-ink-2">{brandName(e.brandId)}</td>}
                    <td className="px-3 py-2 text-ink-2">
                      {e.videoId ? (
                        <a href={`/create?video=${e.videoId}`} className="hover:text-violet-700 hover:underline">
                          {e.what}
                        </a>
                      ) : (
                        e.what
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-ink-3">{e.model}</td>
                    <td className="px-3 py-2 text-right font-mono text-xs">
                      {e.usd != null ? `$${e.usd.toFixed(3)}` : e.credits != null ? `${e.credits} cr` : "—"}
                    </td>
                  </tr>
                ))}
                {entries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-ink-4">
                      Nothing spent yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass-inset bg-white/60 px-4 py-3">
      <div className="label-caps">{label}</div>
      <div className="mt-1 font-serif text-3xl">{value}</div>
    </div>
  );
}

function AboutSection() {
  const { data: info } = useApi<Info>("/api/setup/info");
  const [upd, setUpd] = useState<{ current: string; latest: string | null; updateAvailable: boolean; message: string | null } | null>(null);
  const [checking, setChecking] = useState(false);
  const router = useRouter();
  const { reload } = useStudio();
  const check = async () => {
    setChecking(true);
    try {
      setUpd(await api("/api/setup/update"));
    } finally {
      setChecking(false);
    }
  };
  const rerun = async () => {
    await api("/api/settings", { method: "PATCH", body: { setupDone: false } });
    await reload();
    router.push("/setup");
  };
  return (
    <Section id="about" title="About">
      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/phantom-mark.svg" alt="" className="size-12" />
        <div className="flex-1">
          <div className="font-serif text-2xl">
            Phantom <span className="text-violet-600">Studio</span> <span className="font-mono text-sm text-ink-4">v{info?.version ?? "…"}</span>
          </div>
          <div className="text-sm text-ink-3">
            Free and open source.{" "}
            <a href={PHANTOM_SITE_URL} target="_blank" rel="noreferrer" className="text-violet-700 hover:underline">
              by Phantom AI
            </a>
          </div>
        </div>
        <a href={info?.repoUrl} target="_blank" rel="noreferrer">
          <Button icon={<ExternalLink className="size-4" />}>
            View on GitHub
          </Button>
        </a>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Button icon={<RefreshCw className={cx("size-4", checking && "animate-spin")} />} onClick={check} disabled={checking}>
          Check for updates
        </Button>
        {upd &&
          (upd.message ? (
            <span className="text-sm text-ink-3">{upd.message}.</span>
          ) : upd.updateAvailable ? (
            <span className="text-sm text-ink-2">
              Version <b>{upd.latest}</b> is out. In your Phantom Studio folder run <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-xs">git pull && npm install</code>, then restart.
            </span>
          ) : (
            <span className="flex items-center gap-1 text-sm text-ok">
              <Check className="size-4" /> You&apos;re on the latest version.
            </span>
          ))}
        <Button variant="ghost" className="ml-auto" onClick={rerun}>
          Run setup again
        </Button>
      </div>
    </Section>
  );
}
