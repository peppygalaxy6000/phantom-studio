"use client";
// Client data layer: fetch helper, live event stream, active brand, desktop notifications.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Brand, EventType, ID, Settings, StudioEvent } from "./types";
import { useToast } from "@/components/ui";

// ─── fetch helper ───────────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
/** JSON API call. Throws ApiError with the server's `{ error }` message. */
export async function api<T = unknown>(url: string, init?: Omit<RequestInit, "body"> & { body?: unknown }): Promise<T> {
  const isForm = typeof FormData !== "undefined" && init?.body instanceof FormData;
  const res = await fetch(url, {
    ...init,
    headers: isForm ? init?.headers : { "content-type": "application/json", ...(init?.headers ?? {}) },
    body: init?.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? res.statusText);
  return data as T;
}
export const fileUrl = (relPath: string | null | undefined) => (relPath ? `/api/files/${relPath.split("/").map(encodeURIComponent).join("/")}` : "");
export const assetUrl = (assetId: ID | null | undefined) => (assetId ? `/api/assets/${assetId}/file` : "");
export const assetThumbUrl = (assetId: ID | null | undefined) => (assetId ? `/api/assets/${assetId}/thumb` : "");

// ─── live events (SSE) ──────────────────────────────────────────────────────
type Listener = (e: StudioEvent) => void;
const LiveCtx = createContext<{ subscribe: (l: Listener) => () => void }>({ subscribe: () => () => {} });

export function LiveProvider({ children }: { children: ReactNode }) {
  const listeners = useRef(new Set<Listener>());
  useEffect(() => {
    let es: EventSource | null = null;
    let stop = false;
    let retry: ReturnType<typeof setTimeout>;
    const connect = () => {
      es = new EventSource("/api/events");
      es.onmessage = (m) => {
        const ev = JSON.parse(m.data) as StudioEvent;
        listeners.current.forEach((l) => l(ev));
      };
      es.onerror = () => {
        es?.close();
        if (!stop) retry = setTimeout(connect, 1500);
      };
    };
    connect();
    return () => {
      stop = true;
      clearTimeout(retry);
      es?.close();
    };
  }, []);
  const subscribe = useCallback((l: Listener) => {
    listeners.current.add(l);
    return () => void listeners.current.delete(l);
  }, []);
  return <LiveCtx.Provider value={{ subscribe }}>{children}</LiveCtx.Provider>;
}

/** Run `cb` for matching events. `types` empty = all. */
export function useLive(types: EventType[], cb: Listener, deps: unknown[] = []) {
  const { subscribe } = useContext(LiveCtx);
  const cbRef = useRef(cb);
  useEffect(() => {
    cbRef.current = cb;
  });
  const key = types.join(",");
  useEffect(
    () =>
      subscribe((e) => {
        if (!key || key.split(",").includes(e.type)) cbRef.current(e);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subscribe, key, ...deps],
  );
}

/**
 * GET `url` and keep it fresh: refetches when any of `refreshOn` events arrive (debounced).
 * Pass url = null to skip.
 */
export function useApi<T>(url: string | null, refreshOn: EventType[] = []) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  // The url whose fetch last settled; loading = a url is set and it hasn't settled yet.
  const [settledUrl, setSettledUrl] = useState<string | null>(null);
  const loading = !!url && settledUrl !== url;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const reload = useCallback(async () => {
    if (!url) return;
    try {
      const d = await api<T>(url);
      setData(d);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSettledUrl(url);
    }
  }, [url]);
  useEffect(() => {
    // Fetch on mount / url change. State is set after the await, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);
  useLive(
    refreshOn,
    () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(reload, 150);
    },
    [reload],
  );
  return { data, error, loading, reload, setData };
}

// ─── studio context: settings + active brand ────────────────────────────────
interface StudioCtx {
  settings: Settings | undefined;
  brands: Brand[];
  brand: Brand | null;
  brandId: ID | null;
  setBrand: (id: ID) => Promise<void>;
  reload: () => Promise<void>;
}
const Studio = createContext<StudioCtx>({
  settings: undefined,
  brands: [],
  brand: null,
  brandId: null,
  setBrand: async () => {},
  reload: async () => {},
});
export const useStudio = () => useContext(Studio);

export function StudioProvider({ children }: { children: ReactNode }) {
  const s = useApi<Settings>("/api/settings");
  const b = useApi<Brand[]>("/api/brands", ["brain.updated"]);
  const brands = b.data ?? [];
  const brand = brands.find((x) => x.id === s.data?.activeBrandId) ?? brands[0] ?? null;
  const setBrand = useCallback(
    async (id: ID) => {
      await api("/api/settings", { method: "PATCH", body: { activeBrandId: id } });
      await s.reload();
    },
    [s],
  );
  const reload = useCallback(async () => {
    await Promise.all([s.reload(), b.reload()]);
  }, [s, b]);
  return (
    <Studio.Provider value={{ settings: s.data, brands, brand, brandId: brand?.id ?? null, setBrand, reload }}>
      <Notifier desktop={s.data?.notifications !== false} />
      {children}
    </Studio.Provider>
  );
}

/** Toast + desktop notification when a video needs review / completes / fails. */
function Notifier({ desktop }: { desktop: boolean }) {
  const { push } = useToast();
  useEffect(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  }, []);
  useLive(["video.needs_review", "video.completed", "video.error"], (e) => {
    const title = String(e.data.title ?? "Video");
    const msg =
      e.type === "video.needs_review"
        ? { t: "Storyboard ready for review", tone: "attention" as const }
        : e.type === "video.completed"
          ? { t: "Video completed", tone: "attention" as const }
          : { t: "A video hit an error", tone: "error" as const };
    const open = () => {
      window.location.href = `/create?video=${e.videoId}`;
    };
    push({ title: msg.t, body: title, tone: msg.tone, action: { label: "Open", onClick: open } });
    if (desktop && typeof Notification !== "undefined" && Notification.permission === "granted" && document.visibilityState !== "visible") {
      const n = new Notification(`Phantom Studio · ${msg.t}`, { body: title, icon: "/phantom-mark.svg" });
      n.onclick = () => {
        window.focus();
        open();
      };
    }
  });
  return null;
}
