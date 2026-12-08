"use client";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Brain, Check, Clapperboard, FolderOpen, Film, CircleAlert, RefreshCw } from "lucide-react";
import { Button, cx, useToast } from "@/components/ui";
import { api, useApi, useStudio } from "@/lib/client";
import type { AgentCli } from "@/lib/types";
import { AgentPicker, CopyCmd } from "@/components/settings/AgentPicker";
import { ProviderKeys } from "@/components/settings/ProviderKeys";
import { FFMPEG_INSTALL } from "@/components/settings/agent";
import { PHANTOM_SITE_URL } from "@/lib/constants";
import { BrandStep, ConnectStep, FinishStep, SectionStep, StepHead, useSectionItems } from "@/components/onboarding/BrandSteps";
import { startBrainJob } from "@/components/brain/panels";

const STEPS = ["Welcome", "Agent", "Keys", "Video tools", "Brand", "Products", "Customers", "Voice", "Connect", "Finish"] as const;
const TOTAL = STEPS.length - 1; // numbered steps (Welcome isn't one)
const LAST = STEPS.length - 1;

// The current step survives a reload (setup can take a while if the agent is filling the Brain).
const STEP_KEY = "phantom.setupStep";
const stepListeners = new Set<() => void>();
function useStoredStep(): [number, (n: number) => void] {
  const step = useSyncExternalStore(
    (l) => {
      stepListeners.add(l);
      return () => void stepListeners.delete(l);
    },
    () => Math.min(LAST, Math.max(0, Number(localStorage.getItem(STEP_KEY)) || 0)),
    () => 0,
  );
  const set = (n: number) => {
    localStorage.setItem(STEP_KEY, String(n));
    stepListeners.forEach((l) => l());
  };
  return [step, set];
}

export function SetupWizard() {
  const [step, setStep] = useStoredStep();
  const { settings, brand, reload } = useStudio();
  const [picked, setCli] = useState<AgentCli | null>(null);
  const cli = picked ?? settings?.agentCli ?? null;
  const router = useRouter();
  const { push } = useToast();
  const ffmpeg = useApi<{ installed: boolean }>("/api/setup/ffmpeg");
  const ffOk = !!ffmpeg.data?.installed;
  const products = useSectionItems(brand?.id ?? null, "product").items.length;
  const personas = useSectionItems(brand?.id ?? null, "persona").items.length;
  const [angles, setAngles] = useState(true);
  const [busy, setBusy] = useState(false);

  const chooseCli = async (c: AgentCli) => {
    setCli(c);
    await api("/api/settings", { method: "PATCH", body: { agentCli: c } }).catch(() => {});
  };

  // What blocks Continue on each step (null = free to go on).
  const blocker: string | null =
    step === 1 && !cli
      ? "Pick an installed agent to continue."
      : step === 4 && !brand
        ? "Create your brand to continue."
        : step === 5 && products === 0
          ? "Add at least one product (or let the agent finish) to continue."
          : step === 6 && personas === 0
            ? "Add at least one customer (or let the agent finish) to continue."
            : null;
  const optional = step === 2 || (step === 3 && !ffOk) || step === 7 || step === 8;

  const finish = async () => {
    if (!brand) return push({ title: "Create your brand first", tone: "error" });
    setBusy(true);
    try {
      if (angles) {
        try {
          await startBrainJob(brand.id, "brain.generate_angles", { count: 5 });
        } catch (e) {
          push({ title: "Couldn't start the angles", body: `${(e as Error).message}. You can run it from Brain → Angles.`, tone: "error" });
        }
      }
      await api("/api/settings", { method: "PATCH", body: { setupDone: true, activeBrandId: brand.id, ...(cli ? { agentCli: cli } : {}) } });
      localStorage.removeItem(STEP_KEY);
      await reload();
      router.replace("/create?welcome=1");
    } catch (e) {
      push({ title: "Almost there", body: (e as Error).message, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10">
      <div className="mb-8 flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/phantom-mark.svg" alt="" className="size-8" />
        <span className="font-serif text-[26px] leading-none">
          Phantom <span className="text-violet-600">Studio</span>
        </span>
      </div>

      {/* Stepper */}
      <div className="mb-6 flex max-w-[900px] flex-wrap items-center justify-center gap-1">
        {STEPS.map((s, i) => (
          <button
            key={s}
            onClick={() => i < step && setStep(i)}
            disabled={i > step}
            className={cx(
              "flex h-7.5 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition",
              i === step ? "bg-white text-ink shadow-sm" : i < step ? "text-violet-700 hover:bg-white/60" : "text-ink-4",
            )}
          >
            <span
              className={cx(
                "flex size-4.5 items-center justify-center rounded-full text-[10px]",
                i < step ? "bg-violet-600 text-white" : i === step ? "bg-ink text-white" : "bg-ink/10",
              )}
            >
              {i < step ? <Check className="size-3" /> : i === 0 ? "·" : i}
            </span>
            {s}
          </button>
        ))}
      </div>

      <div className="glass-strong animate-fade-up w-full max-w-[820px] p-8" key={step}>
        {step === 0 && (
          <div className="flex flex-col items-center text-center">
            <div className="text-gradient font-serif text-[56px] leading-[1.02] tracking-tight">Your AI ad studio.</div>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-ink-3">
              Teach it your brand once. Then make scroll-stopping video ads in proven formats, with your own agent doing the work while you do something else.
            </p>
            <div className="mt-8 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
              {[
                { icon: Brain, t: "Brain", b: "Brand, products, customers and angles. Filled by the agent from your links." },
                { icon: Clapperboard, t: "Create", b: "Pick a format. Review the storyboard. Approve, and it renders and edits." },
                { icon: FolderOpen, t: "Library", b: "Uploads, finished videos and b-roll the agent sorts and reuses." },
              ].map((x) => (
                <div key={x.t} className="glass p-4">
                  <x.icon className="size-5 text-violet-600" />
                  <div className="mt-2 font-medium">{x.t}</div>
                  <div className="mt-1 text-[13px] leading-snug text-ink-3">{x.b}</div>
                </div>
              ))}
            </div>
            <p className="mt-6 text-xs text-ink-4">Setup takes about 5 minutes. Everything stays on your computer.</p>
          </div>
        )}

        {step === 1 && (
          <>
            <StepHead n={1} total={TOTAL} title="Connect your agent" sub="Pick the coding agent you already use. It writes the scripts, storyboards and edits." />
            <AgentPicker value={cli} onChange={chooseCli} />
          </>
        )}

        {step === 2 && (
          <>
            <StepHead
              n={2}
              total={TOTAL}
              title="Add generation keys"
              sub="These pay for images, video and voice. Add any provider and say what it is. You can skip this and add keys later in Settings."
            />
            <ProviderKeys compact />
          </>
        )}

        {step === 3 && <FfmpegStep />}

        {step === 4 && <BrandStep n={4} total={TOTAL} />}
        {step === 5 && (
          <SectionStep
            n={5}
            total={TOTAL}
            title="What you sell"
            sub="Add your products: name, price, link, benefits and product photos. Photos keep the product accurate in every video."
            sections={["product"]}
            required="product"
          />
        )}
        {step === 6 && (
          <SectionStep
            n={6}
            total={TOTAL}
            title="Who you sell to"
            sub="Your ideal customer: who they are, their pains, what they want, why they hesitate, and the words they actually use."
            sections={["persona"]}
            required="persona"
          />
        )}
        {step === 7 && (
          <SectionStep
            n={7}
            total={TOTAL}
            title="Voice and rules"
            sub="How the brand sounds, words to use or avoid, and claims you can't make. Optional, but it keeps scripts on-brand and compliant."
            sections={["voice", "rule"]}
          />
        )}
        {step === 8 && <ConnectStep n={8} total={TOTAL} />}
        {step === 9 && <FinishStep n={9} total={TOTAL} angles={angles} setAngles={setAngles} />}

        <div className="mt-8 flex items-center justify-between">
          {step > 0 ? (
            <Button variant="ghost" icon={<ArrowLeft className="size-4" />} onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            {optional && (
              <Button variant="ghost" onClick={() => setStep(step + 1)}>
                Skip for now
              </Button>
            )}
            {step < LAST ? (
              <Button variant="primary" size="lg" onClick={() => setStep(step + 1)} disabled={!!blocker}>
                {step === 0 ? "Get started" : "Continue"} <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button variant="primary" size="lg" loading={busy} disabled={!brand} onClick={finish}>
                Open my studio <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </div>
        {blocker && <p className="mt-2 text-right text-xs text-ink-4">{blocker}</p>}
      </div>

      <a href={PHANTOM_SITE_URL} target="_blank" rel="noreferrer" className="mt-8 text-xs text-ink-4 hover:text-violet-600">
        Open source · by Phantom AI
      </a>
    </div>
  );
}

function FfmpegStep() {
  const { data: ff, reload, loading } = useApi<{ installed: boolean; version: string | null }>("/api/setup/ffmpeg");
  const detect = ff ? { ffmpeg: ff } : null;
  const ok = ff?.installed;
  return (
    <>
      <StepHead n={3} total={TOTAL} title="Video tools" sub="Phantom Studio uses ffmpeg, a free tool, to cut, caption and assemble your videos on your computer." />
      <div className={cx("flex items-center gap-3 rounded-2xl border px-4 py-4", ok ? "border-green-200 bg-green-50/70" : "border-line-2 bg-white/70")}>
        <div className={cx("flex size-10 items-center justify-center rounded-xl", ok ? "bg-green-600 text-white" : "bg-ink text-white")}>
          <Film className="size-4.5" />
        </div>
        <div className="flex-1">
          <div className="font-medium">ffmpeg</div>
          <div className="text-xs text-ink-3">
            {!detect ? "Checking…" : ok ? `Installed${detect.ffmpeg.version ? ` · ${detect.ffmpeg.version}` : ""}. You're set.` : "Not found yet."}
          </div>
        </div>
        {ok ? <Check className="size-5 text-ok" /> : <CircleAlert className="size-5 text-warn" />}
        <Button size="sm" variant="ghost" icon={<RefreshCw className={cx("size-3.5", loading && "animate-spin")} />} onClick={() => reload()}>
          Re-check
        </Button>
      </div>
      {detect && !ok && (
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-sm text-ink-3">Install it with one command, then click Re-check:</p>
          {FFMPEG_INSTALL.map((x) => (
            <div key={x.os} className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-xs text-ink-3">{x.os}</span>
              <CopyCmd cmd={x.cmd} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
