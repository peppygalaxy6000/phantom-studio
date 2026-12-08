"use client";
import { useState } from "react";
import { Check, CircleAlert, Copy, Loader2, RefreshCw, Terminal } from "lucide-react";
import { Badge, Button, cx, useToast } from "@/components/ui";
import { api, useApi } from "@/lib/client";
import type { AgentCli } from "@/lib/types";
import { CLI_META, normalizeDetect } from "./agent";

export function useDetect() {
  const r = useApi<unknown>("/api/agent/detect");
  return { ...r, detect: r.data ? normalizeDetect(r.data) : null };
}

export function CopyCmd({ cmd }: { cmd: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(cmd).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="group flex w-full items-center gap-2 rounded-xl bg-ink px-3 py-2 text-left font-mono text-[12.5px] text-white/90 transition hover:bg-ink-2"
    >
      <span className="text-violet-300">$</span>
      <span className="flex-1 truncate">{cmd}</span>
      {done ? <Check className="size-3.5 text-green-300" /> : <Copy className="size-3.5 text-white/50 group-hover:text-white" />}
    </button>
  );
}

export function AgentPicker({ value, onChange }: { value: AgentCli | null; onChange: (cli: AgentCli) => void }) {
  const { detect, loading, reload, error } = useDetect();
  const [testing, setTesting] = useState<AgentCli | null>(null);
  const [result, setResult] = useState<Partial<Record<AgentCli, { ok: boolean; message: string }>>>({});
  const { push } = useToast();

  const test = async (cli: AgentCli) => {
    setTesting(cli);
    try {
      const r = await api<{ ok: boolean; message?: string; output?: string }>("/api/agent/test", { method: "POST", body: { cli } });
      setResult((x) => ({ ...x, [cli]: { ok: r.ok, message: r.message ?? r.output ?? (r.ok ? "It answered." : "No answer") } }));
    } catch (e) {
      setResult((x) => ({ ...x, [cli]: { ok: false, message: (e as Error).message } }));
    } finally {
      setTesting(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-3">Phantom Studio runs your own agent in the background, on your subscription. No AI key needed.</p>
        <Button
          size="sm"
          variant="ghost"
          icon={<RefreshCw className={cx("size-3.5", loading && "animate-spin")} />}
          onClick={async () => {
            await reload();
            push({ title: "Checked again" });
          }}
        >
          Re-check
        </Button>
      </div>
      {error && !detect && (
        <div className="glass-inset flex items-center gap-2 px-4 py-3 text-sm text-ink-3">
          <CircleAlert className="size-4 text-warn" /> Couldn&apos;t check for agents ({error}).
        </div>
      )}
      {(["claude", "codex", "grok"] as AgentCli[]).map((id) => {
        const info = detect?.clis.find((c) => c.id === id);
        const meta = CLI_META[id];
        const selected = value === id;
        const r = result[id];
        return (
          <div
            key={id}
            className={cx(
              "rounded-2xl border p-4 transition",
              selected ? "border-violet-400 bg-violet-50/70 ring-4 ring-violet-200/50" : "border-line-2 bg-white/70",
            )}
          >
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-ink text-white">
                <Terminal className="size-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{meta.name}</span>
                  <span className="text-xs text-ink-4">by {meta.by}</span>
                  {!detect && loading ? (
                    <Loader2 className="size-3.5 animate-spin text-ink-4" />
                  ) : info?.installed ? (
                    <Badge tone="green">
                      <Check className="size-3" /> Installed{info.version ? ` · ${info.version}` : ""}
                    </Badge>
                  ) : (
                    <Badge>Not found</Badge>
                  )}
                  {info?.installed && info.loggedIn === false && <Badge tone="amber">Not signed in</Badge>}
                </div>
                {r && (
                  <div className={cx("mt-1 flex items-start gap-1 text-xs", r.ok ? "text-ok" : "text-bad")}>
                    {r.ok ? <Check className="mt-px size-3.5 shrink-0" /> : <CircleAlert className="mt-px size-3.5 shrink-0" />}
                    <span className="line-clamp-2">{r.message}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" disabled={!info?.installed} loading={testing === id} onClick={() => test(id)}>
                  Test it
                </Button>
                <Button size="sm" variant={selected ? "primary" : "secondary"} disabled={!info?.installed} onClick={() => onChange(id)}>
                  {selected ? (
                    <>
                      <Check className="size-3.5" /> Using
                    </>
                  ) : (
                    "Use this"
                  )}
                </Button>
              </div>
            </div>
            {detect && !info?.installed && (
              <div className="mt-3 flex flex-col gap-1.5 border-t border-line pt-3">
                {(info?.install ? [info.install] : meta.install).map((c) => (
                  <CopyCmd key={c} cmd={c} />
                ))}
                <p className="text-xs text-ink-3">{info?.login ? `Then sign in: ${info.login}` : meta.login}</p>
              </div>
            )}
            {info?.installed && info.loggedIn === false && (
              <p className="mt-2 text-xs text-ink-3">{info.login ? `Sign in: ${info.login}` : meta.login}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
