import {
  BookOpen,
  Palette,
  Package,
  Users,
  Compass,
  Anchor,
  Swords,
  MessageSquareQuote,
  ShieldCheck,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import type { BrainSection, JobKind } from "@/lib/types";

export type FieldType = "text" | "textarea" | "url" | "chips" | "select" | "ref" | "images";

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  options?: { value: string; label: string }[];
  refSection?: BrainSection;
  hint?: string;
}

export interface SectionDef {
  id: BrainSection;
  label: string;
  singular: string;
  icon: LucideIcon;
  blurb: string;
  titleLabel: string;
  titlePlaceholder: string;
  bodyLabel: string;
  bodyPlaceholder: string;
  fields: FieldDef[];
  /** Target count for the completeness meter. 0 = not counted. */
  target: number;
  /** "Generate with AI" action for the whole section. */
  generate?: { kind: JobKind; label: string };
}

const STATUS_ANGLE = ["idea", "approved", "testing", "winner", "dead"].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }));
const STATUS_HOOK = ["idea", "approved", "used", "winner"].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }));
const HOOK_TYPES = ["question", "callout", "shock", "story", "proof", "contrarian", "pov", "listicle", "before/after"].map((v) => ({
  value: v,
  label: v[0].toUpperCase() + v.slice(1),
}));

export const SECTIONS: SectionDef[] = [
  {
    id: "overview",
    label: "Overview",
    singular: "Note",
    icon: BookOpen,
    blurb: "What the brand is, its story, the offer and why it exists. The agent reads this before every script.",
    titleLabel: "Title",
    titlePlaceholder: "Brand story",
    bodyLabel: "Details",
    bodyPlaceholder: "We started in 2021 after…",
    fields: [
      { key: "tagline", label: "Tagline", type: "text", placeholder: "Sleep like you mean it" },
      { key: "offer", label: "Main offer", type: "text", placeholder: "30-night trial, free shipping" },
    ],
    target: 2,
  },
  {
    id: "branding",
    label: "Branding",
    singular: "Brand note",
    icon: Palette,
    blurb: "Logo, colors and fonts, plus visual rules the agent follows when it makes references and captions.",
    titleLabel: "Rule",
    titlePlaceholder: "Always show the product in natural light",
    bodyLabel: "Details",
    bodyPlaceholder: "Warm, lived-in homes. Never studio white…",
    fields: [],
    target: 1,
  },
  {
    id: "product",
    label: "Products",
    singular: "Product",
    icon: Package,
    blurb: "What you sell. Benefits, objections and proof become the raw material for every script.",
    titleLabel: "Product name",
    titlePlaceholder: "Cloud Pillow",
    bodyLabel: "Description",
    bodyPlaceholder: "What it is and who it's for",
    fields: [
      { key: "price", label: "Price", type: "text", placeholder: "$79" },
      { key: "url", label: "Product page", type: "url", placeholder: "https://…" },
      { key: "benefits", label: "Benefits", type: "chips", placeholder: "Add a benefit, press Enter" },
      { key: "features", label: "Features", type: "chips", placeholder: "Add a feature" },
      { key: "objections", label: "Objections", type: "chips", placeholder: "Why people hesitate" },
      { key: "proof", label: "Proof", type: "chips", placeholder: "Reviews, stats, press" },
      { key: "imageAssetIds", label: "Product images", type: "images", hint: "Used as references so the product looks right in every video." },
    ],
    target: 1,
  },
  {
    id: "persona",
    label: "Customers",
    singular: "Customer profile",
    icon: Users,
    blurb: "Who buys (your ICP). Their pains, desires and the exact words they use make the hooks land.",
    titleLabel: "Name this customer",
    titlePlaceholder: "Exhausted new mom",
    bodyLabel: "Who they are",
    bodyPlaceholder: "28–38, first baby, sleeps 4 hours a night…",
    fields: [
      { key: "age", label: "Age", type: "text", placeholder: "28–38" },
      { key: "gender", label: "Gender", type: "text", placeholder: "Mostly women" },
      { key: "pains", label: "Pains", type: "chips", placeholder: "Add a pain" },
      { key: "desires", label: "Desires", type: "chips", placeholder: "Add a desire" },
      { key: "objections", label: "Objections", type: "chips", placeholder: "Add an objection" },
      { key: "language", label: "Their words", type: "chips", placeholder: "Phrases they actually say", hint: "Lift these from reviews, comments and Reddit." },
      { key: "where", label: "Where they hang out", type: "chips", placeholder: "TikTok, r/beyondthebump…" },
    ],
    target: 1,
  },
  {
    id: "angle",
    label: "Angles",
    singular: "Angle",
    icon: Compass,
    blurb: "The reason to buy, aimed at one customer. Each angle gets tested with several hooks and formats.",
    titleLabel: "Angle",
    titlePlaceholder: "Your pillow is the reason your neck hurts",
    bodyLabel: "Why it works",
    bodyPlaceholder: "Most people blame the mattress…",
    fields: [
      { key: "personaId", label: "For customer", type: "ref", refSection: "persona" },
      { key: "productId", label: "Product", type: "ref", refSection: "product" },
      { key: "enemy", label: "The enemy", type: "text", placeholder: "Flat foam pillows", hint: "The named problem or villain." },
      { key: "promise", label: "The promise", type: "text", placeholder: "Wake up without the stiff neck" },
      { key: "status", label: "Status", type: "select", options: STATUS_ANGLE },
    ],
    target: 3,
    generate: { kind: "brain.generate_angles", label: "Generate angles" },
  },
  {
    id: "hook",
    label: "Hooks",
    singular: "Hook",
    icon: Anchor,
    blurb: "Opening lines for the first 3 seconds. Pick several and turn them into hook variations of one video.",
    titleLabel: "Hook line",
    titlePlaceholder: "I didn't know a pillow could fix this",
    bodyLabel: "Visual / notes",
    bodyPlaceholder: "Opens on her rubbing her neck in the mirror",
    fields: [
      { key: "angleId", label: "Angle", type: "ref", refSection: "angle" },
      { key: "type", label: "Type", type: "select", options: HOOK_TYPES },
      { key: "status", label: "Status", type: "select", options: STATUS_HOOK },
    ],
    target: 5,
    generate: { kind: "brain.generate_hooks", label: "Write hooks" },
  },
  {
    id: "competitor",
    label: "Competitors",
    singular: "Competitor",
    icon: Swords,
    blurb: "Who else sells to your customer. Pull their running ads to see what they're testing.",
    titleLabel: "Competitor",
    titlePlaceholder: "Brand name",
    bodyLabel: "Notes",
    bodyPlaceholder: "What they claim, how they price…",
    fields: [
      { key: "url", label: "Website", type: "url", placeholder: "https://…" },
      { key: "adLibraryUrl", label: "Meta Ad Library URL", type: "url", placeholder: "https://www.facebook.com/ads/library/?…" },
      { key: "country", label: "Country", type: "text", placeholder: "US" },
      { key: "notes", label: "Observations", type: "chips", placeholder: "Add an observation" },
    ],
    target: 1,
  },
  {
    id: "voice",
    label: "Voice",
    singular: "Voice note",
    icon: MessageSquareQuote,
    blurb: "How the brand talks. Words to use and words to never use.",
    titleLabel: "Voice trait",
    titlePlaceholder: "Warm, a little cheeky",
    bodyLabel: "Details",
    bodyPlaceholder: "Talks like a friend who's been there…",
    fields: [
      { key: "use", label: "Say", type: "chips", placeholder: "Words to use" },
      { key: "avoid", label: "Never say", type: "chips", placeholder: "Words to avoid" },
    ],
    target: 1,
  },
  {
    id: "rule",
    label: "Rules",
    singular: "Rule",
    icon: ShieldCheck,
    blurb: "Do's and don'ts for every ad: claims you can't make, compliance, things the client hates.",
    titleLabel: "Rule",
    titlePlaceholder: "Never claim it cures insomnia",
    bodyLabel: "Why",
    bodyPlaceholder: "Health claims get ads rejected",
    fields: [
      {
        key: "kind",
        label: "Type",
        type: "select",
        options: [
          { value: "do", label: "Do" },
          { value: "dont", label: "Don't" },
        ],
      },
    ],
    target: 1,
  },
  {
    id: "insight",
    label: "Insights",
    singular: "Insight",
    icon: Lightbulb,
    blurb: "What's working. Ad performance from Meta and lessons from finished videos land here.",
    titleLabel: "Insight",
    titlePlaceholder: "Story hooks beat question hooks 2:1",
    bodyLabel: "Evidence",
    bodyPlaceholder: "Last 30 days, 12 ads…",
    fields: [{ key: "metric", label: "Metric", type: "text", placeholder: "CTR 2.4%, CPA $18" }],
    target: 0,
  },
];

export const SECTION: Record<BrainSection, SectionDef> = Object.fromEntries(SECTIONS.map((s) => [s.id, s])) as Record<
  BrainSection,
  SectionDef
>;

export const SOURCE_LABEL: Record<string, string> = {
  manual: "Manual",
  agent: "AI",
  import: "Imported",
  shopify: "Shopify",
  meta: "Meta",
  adlibrary: "Ad Library",
};
