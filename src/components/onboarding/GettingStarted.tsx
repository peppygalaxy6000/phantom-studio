"use client";
// "Getting started" checklist on Brain and Create until the basics are done (or it's dismissed).
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ArrowRight, Check, Clapperboard, X } from "lucide-react";
import { Button, IconButton, cx } from "@/components/ui";
import { useApi, useStudio } from "@/lib/client";
import type { BrainItem, Provider, Video } from "@/lib/types";

const KEY = (brandId: string) => `phantom.gettingStarted.dismissed.${brandId}`;
const listeners = new Set<() => void>();
function useDismissed(brandId: string | null): [boolean, () => void] {
  const dismissed = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => (brandId ? localStorage.getItem(KEY(brandId)) === "1" : true),
    () => true,
  );
  const dismiss = () => {
    if (!brandId) return;
    localStorage.setItem(KEY(brandId), "1");
    listeners.forEach((l) => l());
  };
  return [dismissed, dismiss];
}

export function GettingStarted() {
  const { brand, brandId } = useStudio();
  const params = useSearchParams();
  const welcome = params.get("welcome") === "1";
  const [dismissed, dismiss] = useDismissed(brandId);
  const brain = useApi<BrainItem[]>(brandId ? `/api/brain?brandId=${brandId}` : null, ["brain.updated"]);
  const providers = useApi<Provider[]>("/api/providers");
  const vids = useApi<Video[] | { videos: Video[] }>(brandId ? `/api/videos?brandId=${brandId}` : null, ["video.updated"]);
  if (!brand || dismissed || brain.data === undefined || providers.data === undefined || vids.data === undefined) return null;

  const items = Array.isArray(brain.data) ? brain.data : [];
  const videoList = Array.isArray(vids.data) ? vids.data : (vids.data?.videos ?? []);
  const steps = [
    { done: !!(brand.website || brand.colors.length || brand.logoAssetId), t: "Set up your brand", d: "Website, logo and colors", href: "/brain?section=branding" },
    { done: items.some((i) => i.section === "product"), t: "Add a product", d: "With photos, so videos show it right", href: "/brain?section=product" },
    { done: items.some((i) => i.section === "persona"), t: "Describe your customer", d: "Pains, desires, their words", href: "/brain?section=persona" },
    { done: (providers.data ?? []).length > 0, t: "Add a generation key", d: "KIE, fal, Google, OpenAI or any other", href: "/settings" },
    { done: videoList.length > 0, t: "Make your first video", d: "Pick a format and an angle", href: "/create?new=1" },
  ];
  const doneN = steps.filter((s) => s.done).length;
  if (doneN === steps.length) return null;

  return (
    <div className={cx("glass animate-fade-up relative mb-5 overflow-hidden px-5 py-4", welcome && !steps[4].done && "ring-attention")}>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="font-serif text-[22px] leading-tight text-ink">
              {welcome && !steps[4].done ? "Make your first video" : "Getting started"}
            </div>
            <span className="text-xs text-ink-4">
              {doneN} of {steps.length} done
            </span>
          </div>
          <div className="mt-1.5 h-1 w-48 overflow-hidden rounded-full bg-violet-100">
            <div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: `${(doneN / steps.length) * 100}%` }} />
          </div>
        </div>
        {welcome && !steps[4].done && (
          <Link href="/create?new=1">
            <Button variant="primary" icon={<Clapperboard className="size-4" />}>
              New video
            </Button>
          </Link>
        )}
        <IconButton label="Hide checklist" onClick={dismiss}>
          <X className="size-4" />
        </IconButton>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s) => (
          <Link
            key={s.t}
            href={s.href}
            className={cx(
              "group flex items-start gap-2.5 rounded-xl border px-3 py-2.5 transition",
              s.done ? "border-transparent bg-ink/[0.03]" : "border-line bg-white/60 hover:border-violet-300 hover:bg-white",
            )}
          >
            <span
              className={cx(
                "mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full",
                s.done ? "bg-violet-600 text-white" : "border border-line-2 bg-white",
              )}
            >
              {s.done && <Check className="size-3" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cx("block text-[13px] font-medium", s.done ? "text-ink-3 line-through decoration-ink-4/50" : "text-ink")}>{s.t}</span>
              <span className="block truncate text-[12px] text-ink-4">{s.d}</span>
            </span>
            {!s.done && <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-ink-4 transition group-hover:translate-x-0.5 group-hover:text-violet-600" />}
          </Link>
        ))}
      </div>
    </div>
  );
}
