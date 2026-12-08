import type { Asset } from "@/lib/types";

export type LibraryFilter = "all" | "final" | "uploads" | "products" | "broll" | "audio" | "docs" | "images" | "videos";

export function matchesFilter(a: Asset, f: LibraryFilter): boolean {
  switch (f) {
    case "final":
      return a.source === "final";
    case "uploads":
      return a.source === "upload" || a.source === "link";
    case "products":
      return a.kind === "image" && (a.source === "shopify" || a.folder === "Products" || a.folder.startsWith("Products/") || a.tags.includes("product"));
    case "broll":
      return a.source === "broll" || a.folder === "B-roll" || a.folder.startsWith("B-roll/");
    case "audio":
      return a.kind === "audio";
    case "docs":
      return a.kind === "doc";
    case "images":
      return a.kind === "image";
    case "videos":
      return a.kind === "video";
    default:
      return true;
  }
}


export const LIBRARY_FILTERS: { value: LibraryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "final", label: "Finished videos" },
  { value: "uploads", label: "Uploads" },
  { value: "products", label: "Product images" },
  { value: "broll", label: "B-roll" },
  { value: "audio", label: "Audio" },
  { value: "docs", label: "Docs" },
];
