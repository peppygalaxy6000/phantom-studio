"use client";
import { useMemo, useState } from "react";
import { Check, CircleAlert, ExternalLink, KeyRound, Pencil, Plus, Sparkles, Trash2, Zap } from "lucide-react";
import { Badge, Button, cx, EmptyState, Field, IconButton, Input, Modal, Textarea, useConfirm, useToast } from "@/components/ui";
import { api, useApi } from "@/lib/client";
import { CAPABILITIES, type Capability, type Provider, type ProviderKind } from "@/lib/types";
import { CAP_LABEL, normalizeFormats, PROVIDER_KINDS } from "./agent";

type TestState = Record<string, { ok: boolean; message: string } | "testing">;

export function ProviderKeys({ compact = false }: { compact?: boolean }) {
  const { data, reload, error } = useApi<Provider[] | { providers: Provider[] }>("/api/providers");
  const fmts = useApi<unknown>("/api/formats");
  const providers = useMemo(() => (Array.isArray(data) ? data : (data?.providers ?? [])), [data]);
  const formats = normalizeFormats(fmts.data);
  const [editing, setEditing] = useState<Provider | "new" | null>(null);
  const [tests, setTests] = useState<TestState>({});
  const { push } = useToast();
  const { confirm, dialog } = useConfirm();

  const caps = new Set(providers.flatMap((p) => p.capabilities));

  const test = async (id: string) => {
    setTests((t) => ({ ...t, [id]: "testing" }));
    try {
      const r = await api<{ ok: boolean; message: string }>(`/api/providers/${id}/test`, { method: "POST" });
      setTests((t) => ({ ...t, [id]: r }));
    } catch (e) {
      setTests((t) => ({ ...t, [id]: { ok: false, message: (e as Error).message } }));
    }
  };
  const remove = async (p: Provider) => {
    if (!(await confirm(`Remove "${p.label}"?`, "The key is deleted from this computer. Videos already made are kept."))) return;
    try {
      await api(`/api/providers/${p.id}`, { method: "DELETE" });
      reload();
    } catch (e) {
      push({ title: "Couldn't remove key", body: (e as Error).message, tone: "error" });
    }
  };
  const adapter = async (p: Provider) => {
    try {
      await api("/api/setup/adapter", { method: "POST", body: { providerId: p.id } });
      push({ title: "The agent is writing an adapter", body: `It reads the docs for ${p.label} and wires it in. You'll get a notification when it's done.` });
    } catch (e) {
      push({ title: "Couldn't start", body: (e as Error).message, tone: "error" });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {dialog}
      {error && !data ? (
        <div className="glass-inset flex items-center gap-2 px-4 py-3 text-sm text-ink-3">
          <CircleAlert className="size-4 text-warn" /> Keys aren&apos;t available yet ({error}). Restart Phantom Studio if this persists.
        </div>
      ) : providers.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="size-5" />}
          title="No generation keys yet"
          body="Add a key for images, video and voice. One KIE.ai key covers every built-in format. Keys stay on this computer."
          action={
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>
              Add a key
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-2">
          {providers.map((p) => {
            const meta = PROVIDER_KINDS.find((k) => k.kind === p.kind);
            const t = tests[p.id];
            return (
              <div key={p.id} className="glass-inset flex flex-wrap items-center gap-3 bg-white/60 px-4 py-3">
                <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-white font-semibold text-violet-700 shadow-sm">
                  {(meta?.name ?? p.kind).slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {p.label}
                    <span className="font-mono text-[11px] font-normal text-ink-4">{p.apiKeyMasked}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {p.capabilities.map((c) => (
                      <Badge key={c} tone="violet">
                        {CAP_LABEL[c]}
                      </Badge>
                    ))}
                    {p.kind === "custom" && p.notes && <span className="text-xs text-ink-3">“{p.notes}”</span>}
                  </div>
                  {t && t !== "testing" && (
                    <div className={cx("mt-1.5 flex items-center gap-1 text-xs", t.ok ? "text-ok" : "text-bad")}>
                      {t.ok ? <Check className="size-3.5" /> : <CircleAlert className="size-3.5" />} {t.message}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {p.kind === "custom" && (
                    <Button size="sm" variant="ai" icon={<Sparkles className="size-3.5" />} onClick={() => adapter(p)}>
                      Write adapter with AI
                    </Button>
                  )}
                  <Button size="sm" icon={<Zap className="size-3.5" />} loading={t === "testing"} onClick={() => test(p.id)}>
                    Test
                  </Button>
                  <IconButton label="Edit" onClick={() => setEditing(p)}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton label="Remove" onClick={() => remove(p)}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              </div>
            );
          })}
          <div>
            <Button size="sm" icon={<Plus className="size-3.5" />} onClick={() => setEditing("new")}>
              Add another key
            </Button>
          </div>
        </div>
      )}

      {/* What the keys unlock */}
      <div className={cx("glass-inset p-4", compact && "bg-white/40")}>
        <div className="label-caps mb-2">What your keys unlock</div>
        <div className="flex flex-wrap gap-1.5">
          {CAPABILITIES.map((c) => (
            <span
              key={c}
              className={cx(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs",
                caps.has(c) ? "bg-green-50 text-green-700" : "bg-ink/[0.04] text-ink-4",
              )}
            >
              {caps.has(c) ? <Check className="size-3" /> : <span className="size-1.5 rounded-full bg-current" />}
              {CAP_LABEL[c]}
            </span>
          ))}
        </div>
        {formats.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
            <span className="mr-1 self-center text-xs text-ink-3">Formats:</span>
            {formats.map((f) => {
              const missing = f.needs.filter((n) => !caps.has(n));
              return (
                <span
                  key={f.slug}
                  title={missing.length ? `Needs: ${missing.map((m) => CAP_LABEL[m]).join(", ")}` : "Ready"}
                  className={cx("rounded-full px-2.5 py-1 text-xs", missing.length ? "bg-ink/[0.04] text-ink-4" : "bg-violet-100 text-violet-800")}
                >
                  {f.label}
                </span>
              );
            })}
          </div>
        )}
      </div>

      <ProviderModal
        provider={editing}
        onClose={() => setEditing(null)}
        onSaved={async (id) => {
          setEditing(null);
          await reload();
          if (id) test(id);
        }}
      />
    </div>
  );
}

function ProviderModal({ provider, onClose, onSaved }: { provider: Provider | "new" | null; onClose: () => void; onSaved: (id: string | null) => void }) {
  const isNew = provider === "new";
  const existing = provider && provider !== "new" ? provider : null;
  const [kind, setKind] = useState<ProviderKind>("kie");
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [caps, setCaps] = useState<Capability[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [init, setInit] = useState<Provider | "new" | null>(null);

  if (provider !== init) {
    setInit(provider);
    setErr(null);
    setKey("");
    if (existing) {
      setKind(existing.kind);
      setLabel(existing.label);
      setBaseUrl(existing.baseUrl ?? "");
      setNotes(existing.notes ?? "");
      setCaps(existing.capabilities);
    } else if (provider === "new") {
      setKind("kie");
      setLabel("");
      setBaseUrl("");
      setNotes("");
      setCaps(PROVIDER_KINDS[0].caps);
    }
  }

  const meta = PROVIDER_KINDS.find((k) => k.kind === kind)!;
  const pickKind = (k: ProviderKind) => {
    setKind(k);
    setCaps(PROVIDER_KINDS.find((x) => x.kind === k)!.caps);
  };

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const body = {
        kind,
        label: label.trim() || `My ${meta.name} key`,
        baseUrl: baseUrl.trim() || null,
        notes: notes.trim() || null,
        capabilities: caps,
        ...(key.trim() ? { apiKey: key.trim() } : {}),
      };
      if (isNew) {
        if (!key.trim()) throw new Error("Paste the API key");
        if (kind === "custom" && !notes.trim()) throw new Error("Say what this key is for, so the agent knows how to use it");
        const p = await api<Provider>("/api/providers", { method: "POST", body });
        onSaved(p.id);
      } else if (existing) {
        await api(`/api/providers/${existing.id}`, { method: "PATCH", body });
        onSaved(existing.id);
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!provider}
      onClose={onClose}
      title={isNew ? "Add a generation key" : "Edit key"}
      sub="Stored only on this computer, never sent anywhere except the provider itself."
      width={620}
      footer={
        <>
          {err && <span className="mr-auto text-sm text-bad">{err}</span>}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} onClick={save}>
            {isNew ? "Save & test" : "Save"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {isNew && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PROVIDER_KINDS.map((k) => (
              <button
                key={k.kind}
                onClick={() => pickKind(k.kind)}
                className={cx(
                  "rounded-2xl border px-3 py-2.5 text-left transition",
                  kind === k.kind ? "border-violet-400 bg-violet-50 ring-4 ring-violet-200/50" : "border-line-2 bg-white/70 hover:border-violet-300",
                )}
              >
                <div className="text-sm font-medium">{k.name}</div>
                <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-ink-3">{k.blurb}</div>
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={`My ${meta.name} key`} />
          </Field>
          <Field
            label="API key"
            hint={
              meta.keyUrl ? (
                <a href={meta.keyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-700 hover:underline">
                  Get a {meta.name} key <ExternalLink className="size-3" />
                </a>
              ) : !isNew ? (
                "Leave empty to keep the current key."
              ) : undefined
            }
          >
            <Input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={isNew ? "Paste key" : "••••••••"} />
          </Field>
        </div>
        {kind === "custom" && (
          <>
            <Field label="What is this key for?" hint="e.g. “Replicate key, use it for Flux images and Kling video”. The agent reads the provider's docs from this.">
              <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <Field label="API base URL (optional)">
              <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.example.com/v1" />
            </Field>
          </>
        )}
        <Field label="What it can do" hint="Phantom Studio picks a key per job from these.">
          <div className="flex flex-wrap gap-1.5">
            {CAPABILITIES.map((c) => {
              const on = caps.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCaps(on ? caps.filter((x) => x !== c) : [...caps, c])}
                  className={cx(
                    "rounded-full border px-2.5 py-1 text-xs transition",
                    on ? "border-violet-300 bg-violet-100 text-violet-800" : "border-line-2 bg-white text-ink-3 hover:border-violet-300",
                  )}
                >
                  {on && <Check className="mr-1 inline size-3" />}
                  {CAP_LABEL[c]}
                </button>
              );
            })}
          </div>
        </Field>
      </div>
    </Modal>
  );
}
