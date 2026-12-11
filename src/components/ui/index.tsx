"use client";
// Phantom Studio UI kit. Every screen builds from these so the look stays consistent.
import { clsx } from "clsx";
import { Loader2, X } from "lucide-react";
import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";

export const cx = clsx;

// ─── Button ─────────────────────────────────────────────────────────────────
type Variant = "primary" | "secondary" | "ghost" | "danger" | "ai";
type Size = "sm" | "md" | "lg";
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}
const VARIANT: Record<Variant, string> = {
  primary: "bg-ink/90 text-white hover:bg-ink shadow-[0_1px_2px_rgb(18_18_22/0.12)]",
  secondary: "bg-white/70 text-ink-2 border border-line hover:bg-white hover:text-ink hover:border-line-2",
  ghost: "text-ink-3 hover:bg-ink/[0.04] hover:text-ink",
  danger: "bg-white/70 text-bad border border-red-100 hover:bg-red-50",
  /** Agentic actions: "Fill with AI", "Regenerate", "Edit with AI" — a quiet violet tint, not a glow. */
  ai: "bg-violet-50 text-violet-700 border border-violet-200/80 hover:bg-violet-100 hover:border-violet-300 hover:text-violet-800",
};
const SIZE: Record<Size, string> = {
  sm: "h-7.5 px-2.5 text-[12.5px] gap-1.5 rounded-[9px]",
  md: "h-9 px-3.5 text-[13.5px] gap-1.5 rounded-[11px]",
  lg: "h-10 px-4.5 text-sm gap-2 rounded-xl",
};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        "inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  );
});

export function IconButton({ className, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex size-8 items-center justify-center rounded-[10px] text-ink-3 transition hover:bg-ink/5 hover:text-ink disabled:opacity-40",
        className,
      )}
      {...rest}
    />
  );
}

// ─── Inputs ─────────────────────────────────────────────────────────────────
const field =
  "w-full rounded-xl border border-line-2 bg-white/80 px-3 text-sm text-ink placeholder:text-ink-4 shadow-[0_1px_2px_rgb(18_18_22/0.04)] outline-none transition focus:border-violet-400 focus:bg-white focus:ring-4 focus:ring-violet-200/50";
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(field, "h-9.5", className)} {...rest} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cx(field, "min-h-20 py-2 leading-relaxed", className)} {...rest} />;
});
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(field, "h-9.5 appearance-none bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-8", className)} {...rest}>
      {children}
    </select>
  );
}
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("flex flex-col gap-1.5", className)}>
      <span className="text-[13px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

// ─── Surfaces ───────────────────────────────────────────────────────────────
export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cx("glass", className)} {...rest}>
      {children}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: "neutral" | "violet" | "blue" | "green" | "amber" | "red";
  className?: string;
  children: ReactNode;
}) {
  const t = {
    neutral: "bg-ink/[0.06] text-ink-2",
    violet: "bg-violet-100 text-violet-700",
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-600",
  }[tone];
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", t, className)}>{children}</span>;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx("size-4 animate-spin text-violet-600", className)} />;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line-2 bg-white px-1 font-mono text-[10px] text-ink-3">
      {children}
    </kbd>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-line-2 bg-white/40 px-6 py-12 text-center">
      {icon && <div className="flex size-11 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">{icon}</div>}
      <div className="font-serif text-2xl text-ink">{title}</div>
      {body && <div className="max-w-sm text-sm text-ink-3">{body}</div>}
      {action}
    </div>
  );
}

export function SectionTitle({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-serif text-[28px] leading-tight text-ink">{title}</h2>
        {sub && <p className="mt-1 text-sm text-ink-3">{sub}</p>}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}

// ─── Tabs (segmented) ───────────────────────────────────────────────────────
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  className?: string;
}) {
  return (
    <div className={cx("inline-flex rounded-xl bg-ink/[0.05] p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-8 rounded-[10px] px-3 text-[13px] font-medium transition",
            value === o.value ? "bg-white text-ink shadow-sm" : "text-ink-3 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ─── Modal & Drawer ─────────────────────────────────────────────────────────
// Escape closes only the topmost open overlay (a modal over a drawer closes the modal, not both).
const escapeStack: symbol[] = [];
function useEscape(open: boolean, onClose: () => void) {
  const cb = useRef(onClose);
  useEffect(() => {
    cb.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const me = Symbol("overlay");
    escapeStack.push(me);
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || escapeStack[escapeStack.length - 1] !== me) return;
      e.stopImmediatePropagation();
      cb.current();
    };
    window.addEventListener("keydown", h);
    return () => {
      window.removeEventListener("keydown", h);
      const i = escapeStack.indexOf(me);
      if (i >= 0) escapeStack.splice(i, 1);
    };
  }, [open]);
}
const noopSubscribe = () => () => {};
function Portal({ children }: { children: ReactNode }) {
  // true on the client, false during SSR — without a setState-in-effect round trip.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return mounted ? createPortal(children, document.body) : null;
}

export function Modal({
  open,
  onClose,
  title,
  sub,
  children,
  footer,
  width = 640,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgb(30_24_60/0.18)] p-4 pt-[8vh] backdrop-blur-[3px]" onMouseDown={onClose}>
        <div className="glass-strong animate-scale-in flex max-h-[84vh] w-full flex-col" style={{ maxWidth: width }} onMouseDown={(e) => e.stopPropagation()}>
          {(title || sub) && (
            <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
              <div>
                {title && <div className="font-serif text-2xl text-ink">{title}</div>}
                {sub && <div className="mt-0.5 text-sm text-ink-3">{sub}</div>}
              </div>
              <IconButton label="Close" onClick={onClose}>
                <X className="size-4" />
              </IconButton>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5">{children}</div>
          {footer && <div className="flex items-center justify-end gap-2 border-t border-line px-6 py-3.5">{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

/** Large right-side panel (video detail, asset detail). */
export function Drawer({
  open,
  onClose,
  children,
  width = 980,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  width?: number;
}) {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <Portal>
      <div className="fixed inset-0 z-40 bg-[rgb(30_24_60/0.14)] backdrop-blur-[2px]" onMouseDown={onClose}>
        <div
          className="glass-strong absolute top-3 right-3 bottom-3 flex flex-col overflow-hidden"
          style={{ width: `min(${width}px, calc(100vw - 24px))`, animation: "fade-up .3s cubic-bezier(.2,.8,.2,1) both" }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      </div>
    </Portal>
  );
}

// ─── Toasts ─────────────────────────────────────────────────────────────────
export interface Toast {
  id: number;
  title: string;
  body?: string;
  tone?: "info" | "success" | "error" | "attention";
  action?: { label: string; onClick: () => void };
}
const ToastCtx = createContext<{ push: (t: Omit<Toast, "id">) => void }>({ push: () => {} });
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = ++n.current;
    setItems((x) => [...x.slice(-4), { ...t, id }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), t.tone === "error" ? 9000 : 6000);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[360px] flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx(
              "glass-strong animate-fade-up pointer-events-auto flex items-start gap-3 px-4 py-3",
              t.tone === "attention" && "ring-attention",
            )}
          >
            <span
              className={cx(
                "mt-1.5 size-2 shrink-0 rounded-full",
                t.tone === "success" ? "bg-ok" : t.tone === "error" ? "bg-bad" : t.tone === "attention" ? "bg-ring-blue" : "bg-violet-500",
              )}
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-ink">{t.title}</div>
              {t.body && <div className="mt-0.5 text-[13px] text-ink-3">{t.body}</div>}
            </div>
            {t.action && (
              <button className="text-[13px] font-medium text-violet-700 hover:text-violet-900" onClick={t.action.onClick}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ─── Dropzone ───────────────────────────────────────────────────────────────
export function Dropzone({
  onFiles,
  accept,
  multiple = true,
  children,
  className,
}: {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = Array.from(e.dataTransfer.files);
        if (f.length) onFiles(multiple ? f : f.slice(0, 1));
      }}
      onClick={() => input.current?.click()}
      className={cx(
        "flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-4 py-6 text-center text-sm transition",
        over ? "border-violet-500 bg-violet-50 text-violet-800" : "border-line-2 bg-white/50 text-ink-3 hover:border-violet-300 hover:bg-white/70",
        className,
      )}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const f = Array.from(e.target.files ?? []);
          if (f.length) onFiles(f);
          e.target.value = "";
        }}
      />
      {children ?? "Drop files here or click to upload"}
    </div>
  );
}

// ─── Menu (simple dropdown) ─────────────────────────────────────────────────
export function Menu({
  trigger,
  items,
  align = "right",
}: {
  trigger: ReactNode;
  items: ({ label: ReactNode; onClick: () => void; danger?: boolean; icon?: ReactNode } | "sep")[];
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  return (
    <div ref={ref} className="relative inline-block">
      <div
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
      >
        {trigger}
      </div>
      {open && (
        <div
          className={cx(
            "glass-strong animate-scale-in absolute z-50 mt-1.5 min-w-48 p-1.5",
            align === "right" ? "right-0" : "left-0",
          )}
        >
          {items.map((it, i) =>
            it === "sep" ? (
              <div key={i} className="my-1 h-px bg-line" />
            ) : (
              <button
                key={i}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  it.onClick();
                }}
                className={cx(
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition",
                  it.danger ? "text-bad hover:bg-red-50" : "text-ink-2 hover:bg-violet-50 hover:text-ink",
                )}
              >
                {it.icon}
                {it.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** Confirm before destructive actions, without browser dialogs. */
export function useConfirm() {
  const [state, setState] = useState<{ title: string; body?: string; resolve: (ok: boolean) => void } | null>(null);
  const confirm = useCallback(
    (title: string, body?: string) => new Promise<boolean>((resolve) => setState({ title, body, resolve })),
    [],
  );
  const dialog = (
    <Modal
      open={!!state}
      onClose={() => (state?.resolve(false), setState(null))}
      title={state?.title}
      width={420}
      footer={
        <>
          <Button variant="ghost" onClick={() => (state?.resolve(false), setState(null))}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => (state?.resolve(true), setState(null))}>
            Delete
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-3">{state?.body ?? "This can't be undone."}</p>
    </Modal>
  );
  return { confirm, dialog };
}

// ─── Prose (light markdown) ─────────────────────────────────────────────────
// Renders the markdown agents write in Brain bodies and scripts: headings, lists, **bold**, *italic*, [links](url).
// No HTML is ever injected: text becomes React nodes.
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[2]) out.push(<strong key={k} className="font-semibold text-ink-2">{m[2]}</strong>);
    else if (m[3]) out.push(<em key={k}>{m[3]}</em>);
    else if (m[4])
      out.push(
        <a key={k} href={m[5]} target="_blank" rel="noreferrer" className="text-violet-700 underline decoration-violet-300 underline-offset-2 hover:text-violet-900">
          {m[4]}
        </a>,
      );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
export function Prose({ text, className }: { text: string; className?: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(<p key={`p${blocks.length}`}>{inline(para.join(" "), `p${blocks.length}`)}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const L = list.ordered ? "ol" : "ul";
    const k = `l${blocks.length}`;
    blocks.push(
      <L key={k} className={cx("flex flex-col gap-1 pl-5", list.ordered ? "list-decimal" : "list-disc marker:text-violet-400")}>
        {list.items.map((it, i) => (
          <li key={i}>{inline(it, `${k}-${i}`)}</li>
        ))}
      </L>,
    );
    list = null;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    const li = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(line);
    if (!line.trim()) {
      flushPara();
      flushList();
    } else if (h) {
      flushPara();
      flushList();
      blocks.push(
        <div key={`h${blocks.length}`} className={cx("font-medium text-ink", h[1].length <= 2 ? "mt-1 text-[15px]" : "text-[13.5px]")}>
          {inline(h[2], `h${blocks.length}`)}
        </div>,
      );
    } else if (li) {
      flushPara();
      const ordered = !!li[1];
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push(li[2]);
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return <div className={cx("flex flex-col gap-2 text-[13.5px] leading-relaxed text-ink-3", className)}>{blocks}</div>;
}
