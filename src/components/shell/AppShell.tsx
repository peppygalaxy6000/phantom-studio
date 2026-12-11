"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Brain, Clapperboard, FolderOpen, GitBranch, Settings2, Sparkles, ChevronDown, Plus, Check, Swords } from "lucide-react";
import { cx, Kbd, Menu, Modal, Button, Input, Field, useToast } from "@/components/ui";
import { api, useStudio } from "@/lib/client";
import type { Brand } from "@/lib/types";
import { CommandBarSlot } from "./slots";

const TABS = [
  { href: "/brain", label: "Brain", icon: Brain },
  { href: "/create", label: "Create", icon: Clapperboard },
  { href: "/library", label: "Library", icon: FolderOpen },
  { href: "/tree", label: "Tree map", icon: GitBranch },
  { href: "/competitors", label: "Competitors", icon: Swords },
];

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { settings } = useStudio();

  // First run → setup wizard.
  useEffect(() => {
    if (settings && !settings.setupDone && !path.startsWith("/setup")) router.replace("/setup");
  }, [settings, path, router]);

  if (path.startsWith("/setup")) return <>{children}</>;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 px-4 pt-3">
        <div className="glass mx-auto flex h-14 max-w-[1600px] items-center gap-3 px-3 !rounded-[18px] !bg-white/[0.92]">
          <Link href="/create" className="flex items-center gap-2 pr-2 pl-1">
            <img src="/phantom-mark.svg" alt="" className="size-7" />
            <span className="font-serif text-[22px] leading-none tracking-tight">
              Phantom <span className="text-violet-600">Studio</span>
            </span>
          </Link>
          <BrandSwitcher />
          <nav className="ml-2 flex items-center gap-1">
            {TABS.map((t) => {
              const active = path.startsWith(t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  className={cx(
                    "flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition",
                    active ? "bg-white text-ink shadow-[0_1px_3px_rgb(18_18_22/0.08),0_0_0_1px_rgb(18_18_22/0.04)]" : "text-ink-3 hover:bg-white/60 hover:text-ink",
                  )}
                >
                  <t.icon className={cx("size-4", active && "text-violet-600")} />
                  {t.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <CommandBarButton />
            <Link
              href="/settings"
              className={cx(
                "flex size-9 items-center justify-center rounded-xl text-ink-3 transition hover:bg-white/70 hover:text-ink",
                path.startsWith("/settings") && "bg-white text-ink",
              )}
              title="Settings"
            >
              <Settings2 className="size-4" />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5">{children}</main>
      <footer className="pb-4 text-center text-xs text-ink-4">
        Phantom Studio · open source ·{" "}
        <a href="https://phantomads.co" target="_blank" rel="noreferrer" className="hover:text-violet-600">
          by Phantom AI
        </a>
      </footer>
      <CommandBarSlot />
    </div>
  );
}

function CommandBarButton() {
  return (
    <button
      onClick={() => window.dispatchEvent(new CustomEvent("phantom:command"))}
      className="flex h-9 items-center gap-2 rounded-xl border border-line bg-white/60 pr-2 pl-3 text-sm text-ink-3 transition hover:border-violet-300 hover:bg-white hover:text-ink"
    >
      <Sparkles className="size-4 text-violet-600" />
      <span className="hidden whitespace-nowrap xl:inline">Ask the agent…</span>
      <span className="ml-1 flex gap-0.5 xl:ml-3">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </span>
    </button>
  );
}

function BrandSwitcher() {
  const { brands, brand, setBrand, reload } = useStudio();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [site, setSite] = useState("");
  const [busy, setBusy] = useState(false);
  const { push } = useToast();
  const create = async () => {
    setBusy(true);
    try {
      const b = await api<Brand>("/api/brands", { method: "POST", body: { name, website: site } });
      await setBrand(b.id);
      await reload();
      setOpen(false);
      setName("");
      setSite("");
    } catch (e) {
      push({ title: "Couldn't create brand", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Menu
        align="left"
        trigger={
          <button className="flex h-9 items-center gap-2 rounded-xl border border-line bg-white/70 pr-2 pl-2.5 text-sm font-medium whitespace-nowrap text-ink transition hover:border-violet-300 hover:bg-white">
            <span className="flex size-5 items-center justify-center rounded-md bg-gradient-to-br from-violet-400 to-violet-700 text-[10px] font-bold text-white">
              {(brand?.name ?? "?").slice(0, 1).toUpperCase()}
            </span>
            {brand?.name ?? "No brand"}
            <ChevronDown className="size-3.5 text-ink-3" />
          </button>
        }
        items={[
          ...brands.map((b) => ({
            label: b.name,
            icon: b.id === brand?.id ? <Check className="size-3.5 text-violet-600" /> : <span className="size-3.5" />,
            onClick: () => setBrand(b.id),
          })),
          "sep" as const,
          { label: "New brand", icon: <Plus className="size-3.5" />, onClick: () => setOpen(true) },
        ]}
      />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="New brand"
        sub="Each brand has its own Brain, board and Library."
        width={460}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={busy} disabled={!name.trim()} onClick={create}>
              Create brand
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Field label="Brand name">
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Skincare" />
          </Field>
          <Field label="Website (optional)" hint="The agent can fill the Brain from it later.">
            <Input value={site} onChange={(e) => setSite(e.target.value)} placeholder="https://…" />
          </Field>
        </div>
      </Modal>
    </>
  );
}
