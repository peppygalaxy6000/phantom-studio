"use client";
// ⌘K command palette + chat with the user's agent. The agent runs as a `chat.run` job with full `ps` tool access,
// so it can create videos, edit the Brain, file b-roll, etc. — the same actions as the buttons.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUp,
  Brain,
  Clapperboard,
  CornerDownLeft,
  FolderOpen,
  Globe,
  Loader2,
  RotateCcw,
  Settings2,
  Sparkles,
  Upload,
  X,
  Square,
} from "lucide-react";
import { cx, Kbd, useToast } from "@/components/ui";
import { api, useApi, useLive, useStudio } from "@/lib/client";
import type { ChatMessage, Job } from "@/lib/types";

interface ChatData {
  messages: ChatMessage[];
  pending: Job[];
}

const SUGGESTIONS = [
  "Make 3 UGC videos for my best angle",
  "Fill my Brain from my website",
  "Write 10 hooks for my main product",
  "Which of my angles should I test next?",
];

export function CommandBar() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(-1);
  const [sending, setSending] = useState(false);
  const [steps, setSteps] = useState<Record<string, string[]>>({});
  const router = useRouter();
  const path = usePathname();
  const { brand, brandId } = useStudio();
  const { push } = useToast();
  const input = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const chat = useApi<ChatData>(open ? `/api/chat?brandId=${brandId ?? ""}` : null, ["chat.message", "job.updated"]);
  const messages = useMemo(() => chat.data?.messages ?? [], [chat.data]);
  const pending = chat.data?.pending ?? [];
  const thinking = pending.length > 0 || sending;

  // Open/close: ⌘K / Ctrl+K, header button event, Esc.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") setOpen(false);
    };
    const onCmd = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("phantom:command", onCmd);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("phantom:command", onCmd);
    };
  }, []);
  useEffect(() => {
    if (open) setTimeout(() => input.current?.focus(), 30);
  }, [open]);
  // Close on navigation and reset the input whenever it closes.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setQ("");
      setSel(-1);
    }
  }

  // Condensed "thinking" steps from the running chat job's log.
  useLive(["job.log"], (e) => {
    const jobId = String(e.data.jobId ?? "");
    if (!pending.some((p) => p.id === jobId)) return;
    const line = String(e.data.line ?? "").trim();
    if (!line) return;
    setSteps((s) => ({ ...s, [jobId]: [...(s[jobId] ?? []), line].slice(-6) }));
  });
  useLive(["job.updated"], (e) => {
    if (e.data.kind === "chat.run" && e.data.status === "error") push({ title: "The agent hit an error", body: "Open Settings → Agent to test your CLI.", tone: "error" });
  });

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, thinking, steps]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  const actions = useMemo(
    () => [
      { id: "new", label: "New video", hint: "Open the new video popup", icon: Clapperboard, run: () => go("/create?new=1") },
      { id: "fill", label: "Fill Brain from a link", hint: "Website, store, socials, competitors", icon: Globe, run: () => go("/brain?fill=1") },
      { id: "upload", label: "Upload to Library", hint: "Videos, product photos, audio, docs", icon: Upload, run: () => go("/library?upload=1") },
      { id: "brain", label: "Go to Brain", hint: "", icon: Brain, run: () => go("/brain") },
      { id: "create", label: "Go to Create", hint: "", icon: Clapperboard, run: () => go("/create") },
      { id: "library", label: "Go to Library", hint: "", icon: FolderOpen, run: () => go("/library") },
      { id: "settings", label: "Settings", hint: "Agent, keys, brands", icon: Settings2, run: () => go("/settings") },
    ],
    [go],
  );
  const needle = q.trim().toLowerCase();
  const matched = needle ? actions.filter((a) => a.label.toLowerCase().includes(needle)).slice(0, 4) : messages.length ? [] : actions.slice(0, 3);

  const send = async (text?: string) => {
    const content = (text ?? q).trim();
    if (!content || sending) return;
    setSending(true);
    setQ("");
    setSel(-1);
    try {
      await api("/api/chat", { method: "POST", body: { brandId, content } });
      await chat.reload();
    } catch (e) {
      push({ title: "Couldn't send", body: (e as Error).message, tone: "error" });
      setQ(content);
    } finally {
      setSending(false);
    }
  };
  const clear = async () => {
    await api(`/api/chat?brandId=${brandId ?? ""}`, { method: "DELETE" });
    setSteps({});
    chat.reload();
  };
  const stop = async () => {
    for (const p of pending) await api(`/api/jobs/${p.id}/cancel`, { method: "POST" }).catch(() => {});
    chat.reload();
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-start justify-center bg-[rgb(30_24_60/0.2)] p-4 pt-[9vh] backdrop-blur-[3px]" onMouseDown={() => setOpen(false)}>
      <div className="glass-strong animate-scale-in flex max-h-[78vh] w-full max-w-[720px] flex-col overflow-hidden" onMouseDown={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center gap-2 border-b border-line px-5 py-3">
          <div className="flex size-7 items-center justify-center rounded-lg bg-gradient-to-b from-violet-500 to-violet-700 text-white">
            <Sparkles className="size-3.5" />
          </div>
          <div className="text-sm font-medium">Agent</div>
          <div className="text-xs text-ink-4">· {brand ? brand.name : "no brand selected"}</div>
          <div className="ml-auto flex items-center gap-1">
            {messages.length > 0 && (
              <button onClick={clear} className="flex h-7 items-center gap-1 rounded-lg px-2 text-xs text-ink-3 hover:bg-ink/5 hover:text-ink">
                <RotateCcw className="size-3" /> New chat
              </button>
            )}
            <button onClick={() => setOpen(false)} className="flex size-7 items-center justify-center rounded-lg text-ink-3 hover:bg-ink/5" aria-label="Close">
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {messages.length === 0 && !thinking ? (
            <div className="flex flex-col gap-5">
              <div>
                <div className="font-serif text-[28px] leading-tight">What should we make?</div>
                <p className="mt-1 text-sm text-ink-3">The agent can do anything the buttons do: create videos, fill your Brain, write hooks, sort your Library.</p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="glass-inset flex items-center gap-2 px-3.5 py-3 text-left text-sm text-ink-2 transition hover:border-violet-300 hover:bg-violet-50 hover:text-ink"
                  >
                    <Sparkles className="size-3.5 shrink-0 text-violet-500" />
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {messages.map((m) => (
                <Bubble key={m.id} m={m} />
              ))}
              {thinking && (
                <div className="flex flex-col gap-1.5 self-start rounded-2xl rounded-tl-md border border-violet-200 bg-violet-50/70 px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-sm text-violet-800">
                    <Loader2 className="size-3.5 animate-spin" />
                    {pending[0]?.label && pending[0].label !== "chat.run" ? pending[0].label : "Thinking…"}
                    <button onClick={stop} className="ml-2 flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-violet-700 hover:bg-violet-100">
                      <Square className="size-2.5 fill-current" /> Stop
                    </button>
                  </div>
                  {pending.flatMap((p) => steps[p.id] ?? []).map((s, i) => (
                    <div key={i} className="truncate font-mono text-[11px] text-ink-3">
                      › {s}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {matched.length > 0 && (
            <div className="mt-5">
              <div className="label-caps mb-1.5">{needle ? "Actions" : "Quick actions"}</div>
              <div className="flex flex-col gap-0.5">
                {matched.map((a, i) => (
                  <button
                    key={a.id}
                    onMouseEnter={() => setSel(i)}
                    onClick={a.run}
                    className={cx("flex items-center gap-3 rounded-xl px-3 py-2 text-left transition", sel === i ? "bg-violet-50" : "hover:bg-ink/[0.03]")}
                  >
                    <a.icon className="size-4 text-violet-600" />
                    <span className="text-sm text-ink">{a.label}</span>
                    {a.hint && <span className="text-xs text-ink-4">{a.hint}</span>}
                    {sel === i && <CornerDownLeft className="ml-auto size-3.5 text-ink-4" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-line p-3">
          <div className="flex items-end gap-2 rounded-2xl border border-line-2 bg-white px-3 py-2 shadow-sm focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-200/50">
            <textarea
              ref={input}
              rows={1}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setSel(-1);
                e.target.style.height = "auto";
                e.target.style.height = Math.min(160, e.target.scrollHeight) + "px";
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && matched.length) {
                  e.preventDefault();
                  setSel((s) => Math.min(matched.length - 1, s + 1));
                } else if (e.key === "ArrowUp" && matched.length) {
                  e.preventDefault();
                  setSel((s) => Math.max(-1, s - 1));
                } else if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (sel >= 0 && matched[sel]) matched[sel].run();
                  else send();
                }
              }}
              placeholder={brand ? `Ask the agent anything about ${brand.name}…` : "Ask the agent…"}
              className="max-h-40 min-h-6 flex-1 resize-none bg-transparent py-1 text-[15px] outline-none placeholder:text-ink-4"
            />
            <button
              onClick={() => send()}
              disabled={!q.trim() || sending}
              className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-violet-500 to-violet-700 text-white shadow transition disabled:opacity-40"
              aria-label="Send"
            >
              {sending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
            </button>
          </div>
          <div className="mt-2 flex items-center gap-3 px-1 text-[11px] text-ink-4">
            <span className="flex items-center gap-1">
              <Kbd>↵</Kbd> send
            </span>
            <span className="flex items-center gap-1">
              <Kbd>⇧</Kbd>
              <Kbd>↵</Kbd> new line
            </span>
            <span className="flex items-center gap-1">
              <Kbd>esc</Kbd> close
            </span>
            <span className="ml-auto">Runs on your own agent CLI</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Bubble({ m }: { m: ChatMessage }) {
  const mine = m.role === "user";
  if (m.role === "system") return <div className="self-center text-xs text-ink-4">{m.content}</div>;
  return (
    <div
      className={cx(
        "animate-fade-up max-w-[85%] whitespace-pre-wrap px-3.5 py-2.5 text-sm leading-relaxed",
        mine ? "self-end rounded-2xl rounded-tr-md bg-ink text-white" : "self-start rounded-2xl rounded-tl-md border border-line bg-white text-ink",
      )}
    >
      {renderLinks(m.content)}
    </div>
  );
}

/** Turn in-app paths (/create?video=…) and URLs in agent replies into links. */
function renderLinks(text: string) {
  const parts = text.split(/(https?:\/\/\S+|\/(?:create|brain|library|settings)\S*)/g);
  return parts.map((p, i) =>
    /^(https?:\/\/|\/(create|brain|library|settings))/.test(p) ? (
      <a key={i} href={p} target={p.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="underline decoration-violet-400 underline-offset-2 hover:text-violet-700">
        {p}
      </a>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}
