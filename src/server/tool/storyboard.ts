// Normalises whatever JSON an agent writes into a valid Storyboard: fills ids, defaults, indexes,
// keeps generated asset links from the previous version when ids match.
import { nanoid } from "nanoid";
import type { Reference, Scene, Storyboard } from "@/lib/types";

const s = (v: unknown, d = "") => (typeof v === "string" ? v : v == null ? d : String(v));
const n = (v: unknown, d: number) => (typeof v === "number" && isFinite(v) ? v : isFinite(Number(v)) && v !== "" && v != null ? Number(v) : d);
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const REF_KINDS = ["character", "product", "set", "style", "other"] as const;

export function normalizeStoryboard(input: unknown, prev?: Storyboard | null): Storyboard {
  const o = (input ?? {}) as Record<string, unknown>;
  const prevRefs = new Map((prev?.references ?? []).map((r) => [r.id, r]));
  const prevScenes = new Map((prev?.scenes ?? []).map((sc) => [sc.id, sc]));

  const references: Reference[] = arr<Record<string, unknown>>(o.references).map((r) => {
    const id = s(r.id) || "ref_" + nanoid(8);
    const old = prevRefs.get(id);
    const kind = (REF_KINDS as readonly string[]).includes(s(r.kind)) ? (s(r.kind) as Reference["kind"]) : "other";
    const prompt = s(r.prompt);
    const assetId = r.assetId !== undefined ? (s(r.assetId) || null) : (old?.assetId ?? null);
    // A changed prompt invalidates the old image.
    const stale = old && old.prompt !== prompt && r.assetId === undefined;
    return {
      id,
      kind,
      name: s(r.name) || kind,
      prompt,
      assetId: stale ? null : assetId,
      status: stale ? "pending" : ((s(r.status) as Reference["status"]) || old?.status || (assetId ? "ready" : "pending")),
    };
  });
  const refIds = new Set(references.map((r) => r.id));

  const scenes: Scene[] = arr<Record<string, unknown>>(o.scenes).map((sc, i) => {
    const id = s(sc.id) || "scn_" + nanoid(8);
    const old = prevScenes.get(id);
    const pick = <K extends keyof Scene>(k: K, d: Scene[K]): Scene[K] => (sc[k] !== undefined ? (sc[k] as Scene[K]) : old ? old[k] : d);
    const imagePrompt = s(pick("imagePrompt", ""));
    const videoPrompt = s(pick("videoPrompt", ""));
    const dialogue = s(pick("dialogue", ""));
    const frameStale = old && old.imagePrompt !== imagePrompt && sc.startFrameAssetId === undefined;
    const clipStale = old && (old.videoPrompt !== videoPrompt || old.dialogue !== dialogue || frameStale) && sc.clipAssetId === undefined;
    return {
      id,
      index: i,
      durationSec: Math.max(1, n(pick("durationSec", 5), 5)),
      shot: s(pick("shot", "")),
      dialogue,
      onScreenText: s(pick("onScreenText", "")),
      imagePrompt,
      videoPrompt,
      referenceIds: arr<string>(pick("referenceIds", [])).map(String).filter((r) => refIds.has(r)),
      startFrameAssetId: frameStale ? null : ((pick("startFrameAssetId", null) as string | null) || null),
      clipAssetId: clipStale ? null : ((pick("clipAssetId", null) as string | null) || null),
      brollAssetId: (pick("brollAssetId", null) as string | null) || null,
      status: clipStale ? "pending" : ((pick("status", "pending") as Scene["status"]) ?? "pending"),
      qc: clipStale ? null : ((pick("qc", null) as Scene["qc"]) ?? null),
    };
  });

  return {
    title: s(o.title, prev?.title ?? "Untitled"),
    concept: s(o.concept, prev?.concept ?? ""),
    hook: s(o.hook, prev?.hook ?? ""),
    script: s(o.script, prev?.script ?? ""),
    scenes,
    references,
    music: s(o.music, prev?.music ?? ""),
    captions: s(o.captions, prev?.captions ?? ""),
    editNotes: s(o.editNotes, prev?.editNotes ?? ""),
    hookVariants: arr<Record<string, unknown>>(o.hookVariants ?? prev?.hookVariants).map((h) => ({
      id: s(h.id) || "hk_" + nanoid(8),
      hook: s(h.hook),
      sceneOverride: (h.sceneOverride as Partial<Scene> | null) ?? null,
    })),
  };
}

/** Short schema text for agent prompts. */
export const STORYBOARD_SCHEMA = `{
  "title": "short working title",
  "concept": "one paragraph: who, what happens, why it sells",
  "hook": "the opening line / first-second idea",
  "script": "the full script as readable text (speaker labels if several)",
  "references": [
    { "id": "ref_creator", "kind": "character|product|set|style|other", "name": "Maya (creator)",
      "prompt": "full image prompt for this reference (character sheet, product shot, set plate…)" }
  ],
  "scenes": [
    { "id": "scn_1", "durationSec": 3, "shot": "what we see, camera, framing",
      "dialogue": "exact spoken words in this scene (\\"\\" if none)", "onScreenText": "burned-in text (\\"\\" if none)",
      "imagePrompt": "start-frame prompt", "videoPrompt": "motion/performance prompt for the video model",
      "referenceIds": ["ref_creator", "ref_product"], "brollAssetId": null }
  ],
  "music": "music direction (or \\"\\" for none)",
  "captions": "caption style: tiktok | bold | minimal, and position lower | center",
  "editNotes": "pacing, cuts, sound, anything the editor must know",
  "hookVariants": [ { "hook": "alternative opening line", "sceneOverride": { "dialogue": "…", "onScreenText": "…", "videoPrompt": "…" } } ]
}`;
