"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check, Crosshair, Dna as DnaIcon, Lock, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { DNA_MAX_REFERENCES, DNA_MIN_REFERENCES, type Dna } from "@/lib/dna";
import { CreatorsWorkspace } from "./CreatorsWorkspace";
import { DnaDrop } from "./DnaDrop";
import { DnaHelix } from "./DnaHelix";
import { DnaLibrary } from "./DnaLibrary";
import { Starfield } from "./Starfield";
import { useDnaLibrary } from "./useDnaLibrary";
import { humanError } from "@/lib/ui/human-error";

const rise = (ms: number) => ({ animationDelay: `${ms}ms` });

/** Era for Creators: the AI editing system for serious creators and editing agencies. */
export function CreatorsHome() {
  const router = useRouter();
  const library = useDnaLibrary();
  const [loaded, setLoaded] = useState<{ name: string } | { error: string } | null>(null);

  async function onLoaded(dna: Dna) {
    try {
      await library.save(dna);
      setLoaded({ name: dna.name });
    } catch (err) {
      setLoaded({ error: humanError(err) });
    }
  }

  return (
    <div data-dark-stage className="creators relative isolate overflow-hidden">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section aria-labelledby="creators-title" className="relative min-h-[calc(100svh-68px)] overflow-hidden">
        <Starfield />
        <div aria-hidden className="pointer-events-none absolute inset-x-[-30%] bottom-[-58%] h-[100%] rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,90,31,0.62),rgba(255,90,31,0.16)_58%,transparent)] blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(transparent,rgba(255,90,31,0.18))]" />

        <div className="container-era relative flex flex-col items-center pb-10 pt-16 text-center md:pt-24">
          <p className="cr-rise inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-[11px] tracking-[0.18em] text-[#FF8A5C]" style={rise(0)}>
            <span className="size-1.5 rounded-full bg-[#FF5A1F] shadow-[0_0_8px_#FF5A1F]" aria-hidden /> ERA FOR CREATORS
          </p>
          <h1 id="creators-title" className="cr-rise mx-auto mt-6 max-w-4xl font-display text-[clamp(2.4rem,6.4vw,5rem)] font-semibold leading-[1.03] tracking-[-0.04em]" style={rise(90)}>
            The AI editing system for <span className="bg-[linear-gradient(180deg,#FFFFFF,#FF8A5C)] bg-clip-text text-transparent">serious creators</span> and editing agencies.
          </h1>
          <p className="cr-rise mx-auto mt-6 max-w-xl text-lg leading-relaxed text-white/60" style={rise(180)}>
            Teach Era how you edit once. Every video after that starts from your style — your pacing, transitions, type, zooms and colours — and revisions target only what you ask.
          </p>
          <div className="cr-rise mt-8 flex flex-wrap justify-center gap-3" style={rise(270)}>
            <a href="#creator-workspace" className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#FF5A1F] px-7 text-[0.9375rem] font-medium text-[#12110F] shadow-[0_12px_40px_-14px_#FF5A1F] transition-transform hover:-translate-y-0.5">
              <Sparkles className="size-4" aria-hidden /> Open Creator Workspace <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
            <Link href="/creators/dna" className="group inline-flex h-12 items-center gap-2 rounded-full bg-white px-7 text-[0.9375rem] font-medium text-black transition-transform hover:-translate-y-0.5">
              <DnaIcon className="size-4" aria-hidden /> Build your Era DNA <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <a href="#my-dna" className="inline-flex h-12 items-center rounded-full border border-white/15 bg-white/[0.04] px-7 text-[0.9375rem] font-medium text-white/85 transition-colors hover:border-white/40 hover:text-white">
              Load my DNA
            </a>
          </div>
          <div className="cr-rise mt-12" style={rise(380)}>
            <DnaHelix rows={13} pitch={22} radius={104} bar={9.5} />
          </div>
        </div>
      </section>

      {/* ── Creator Workspace (Prompt + AI Clipping + Reference Video) ───── */}
      <section aria-labelledby="next-title" className="relative scroll-mt-20 border-t border-white/[0.07] py-16 md:py-24">
        <div className="container-era">
          <CreatorsWorkspace
            activeDna={library.active}
            allDnas={library.entries.map((e) => e.dna)}
            onSelectDna={(id) => library.setActive(id)}
          />
        </div>
      </section>

      {/* ── Era DNA ──────────────────────────────────────────────────────── */}
      <section aria-labelledby="dna-title" className="relative border-t border-white/[0.07] py-20 md:py-28">
        <div className="container-era grid items-center gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="font-mono text-xs tracking-[0.18em] text-[#FF8A5C]">01 · ERA DNA</p>
            <h2 id="dna-title" className="mt-4 font-display text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.05] tracking-[-0.035em]">An AI editor that learns your editing style.</h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/60">
              Show Era {DNA_MIN_REFERENCES}–{DNA_MAX_REFERENCES} edits you love and set how you like things to move. Era turns it into a named, reusable editing profile — so every video uses it automatically, instead of starting from a blank brand kit.
            </p>
            <ol className="mt-8 grid gap-3">
              {[
                ["Upload the edits you love", `${DNA_MIN_REFERENCES}–${DNA_MAX_REFERENCES} reference videos or links — yours or anyone’s you want to edit like.`],
                ["Shape the profile", "Animation pacing, transitions, typography, zooms, caption and graphic colours, retention, and what to never do."],
                ["Save it, name it, reuse it", "Your DNA saves to your account and downloads as a PDF. Pick it any time and the memory is already there."],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#FF5A1F]/15 font-mono text-xs text-[#FF8A5C]">0{i + 1}</span>
                  <span>
                    <span className="block font-medium">{t}</span>
                    <span className="mt-0.5 block text-sm text-white/55">{d}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/creators/dna" className="group mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-[#FF5A1F] px-7 text-[0.9375rem] font-medium text-[#12110F] shadow-[0_12px_40px_-14px_#FF5A1F] transition-transform hover:-translate-y-0.5">
              Open Era DNA <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>
          <div className="lg:col-span-6">
            <DnaCardMock active={library.active} />
          </div>
        </div>
      </section>

      {/* ── Precision editing ────────────────────────────────────────────── */}
      <section aria-labelledby="precision-title" className="relative border-t border-white/[0.07] py-20 md:py-28">
        <div className="container-era grid items-center gap-14 lg:grid-cols-12">
          <div className="order-2 lg:order-1 lg:col-span-6">
            <PrecisionMock />
          </div>
          <div className="order-1 lg:order-2 lg:col-span-6">
            <p className="font-mono text-xs tracking-[0.18em] text-[#FF8A5C]">02 · PRECISION EDITING</p>
            <h2 id="precision-title" className="mt-4 font-display text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.05] tracking-[-0.035em]">Change one moment. Keep everything else.</h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/60">
              Open any finished edit in the timeline and a chat docks beside it. Tell Era what to change and when — it pins the request to that section, locks the rest, and sends only that change. No more revisions that quietly redo the parts you liked.
            </p>
            <ul className="mt-6 grid gap-2 text-sm text-white/70">
              {["Name a time — “at 00:34” or “from 0:30 to 0:40” — or pin it to the playhead", "See the locked range on the timeline before anything is sent", "Resize the chat or take it full screen"].map((x) => (
                <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[#FF8A5C]" aria-hidden /> {x}</li>
              ))}
            </ul>
            <Link href="/projects" className="mt-8 inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-7 text-[0.9375rem] font-medium text-white/85 transition-colors hover:border-white/40 hover:text-white">
              Open my projects
            </Link>
          </div>
        </div>
      </section>

      {/* ── My DNA ───────────────────────────────────────────────────────── */}
      <section id="my-dna" aria-labelledby="my-dna-title" className="relative scroll-mt-20 border-t border-white/[0.07] py-20 md:py-28">
        <div className="container-era grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs tracking-[0.18em] text-[#FF8A5C]">03 · MY DNA</p>
            <h2 id="my-dna-title" className="mt-4 font-display text-[clamp(1.8rem,3.6vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.03em]">Your profiles, ready when you are.</h2>
            <p className="mt-4 text-white/60">Pick a profile to make it active. Have a DNA PDF? Drop it below — Era reads your profile straight out of the file.</p>
            <DnaDrop className="mt-8" onLoaded={(d) => void onLoaded(d)} />
            <div aria-live="polite">
              {loaded && "name" in loaded && (
                <p className="mt-3 flex items-center gap-2 text-sm text-[#FF8A5C]">
                  <Check className="size-4" aria-hidden /> Loaded “{loaded.name}” — it’s your active DNA.
                </p>
              )}
              {loaded && "error" in loaded && <p role="alert" className="mt-3 text-sm text-danger">{loaded.error}</p>}
            </div>
          </div>
          <div className="lg:col-span-7">
            <DnaLibrary library={library} onEdit={(id) => router.push(`/creators/dna?id=${encodeURIComponent(id)}`)} />
          </div>
        </div>
      </section>
    </div>
  );
}

/** A preview of what a DNA profile looks like (the active one, when there is one). */
function DnaCardMock({ active }: { active: Dna | null }) {
  const colors = active ? active.graphics.palettes[active.graphics.types[0]] : ["#FF5A1F", "#FFFFFF", "#0A0A0B", "#FFB08A"];
  return (
    <div className="relative mx-auto max-w-md">
      <div aria-hidden className="absolute -inset-10 rounded-full bg-[radial-gradient(closest-side,rgba(255,90,31,0.35),transparent)] blur-2xl" />
      <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(160deg,#10131C,#07080B)] p-6 shadow-[0_40px_120px_-40px_rgba(255,90,31,0.6)]">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#FF8A5C]">ERA DNA</p>
          <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] text-white/60">{active ? "Active" : "Example"}</span>
        </div>
        <p className="mt-3 truncate font-display text-2xl font-semibold tracking-[-0.02em]">{active?.name ?? "Talking-head punch"}</p>
        <div className="mt-4 flex justify-center">
          <DnaHelix rows={9} pitch={18} radius={86} bar={8} />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-2 text-xs">
          {[
            ["Pacing", active ? active.style.pacing : "punchy"],
            ["Zooms", active ? active.style.zooms : "punch"],
            ["Type", active ? active.style.typography : "grotesk"],
            ["References", active ? String(active.references.length) : "4"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white/[0.04] px-3 py-2">
              <dt className="text-white/45">{k}</dt>
              <dd className="mt-0.5 font-medium capitalize">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex gap-1.5" aria-label="Motion graphics colours">
          {colors.map((c, i) => (
            <span key={i} className="h-7 flex-1 rounded-lg ring-1 ring-white/10" style={{ background: c }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** A still of the precision chat, for the explainer. */
function PrecisionMock() {
  return (
    <div className="relative mx-auto max-w-lg overflow-hidden rounded-[28px] border border-white/10 bg-[#0B0C10] shadow-[0_40px_120px_-40px_rgba(255,90,31,0.55)]">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-sm">
        <span className="flex size-7 items-center justify-center rounded-full bg-[#FF5A1F]/20 text-[#FFB08A]"><Crosshair className="size-3.5" aria-hidden /></span>
        Precision editing
      </div>
      <div className="space-y-3 p-4 text-sm">
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-white px-3.5 py-2.5 text-black">Keep everything the same, but replace the animation at 00:34 with a cleaner graph.</p>
        <div className="rounded-2xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/[0.08] p-3.5">
          <p className="text-white/85">I’ll change only <strong className="text-white">00:32–00:36</strong> and lock everything else.</p>
          <div className="relative mt-3 h-7 overflow-hidden rounded-md bg-white/[0.06]" aria-hidden>
            <div className="absolute inset-y-0 left-0 flex w-[53%] items-center pl-1.5 text-white/35"><Lock className="size-3" /></div>
            <div className="absolute inset-y-0 left-[53%] w-[7%] rounded-[4px] bg-[#FF5A1F] shadow-[0_0_16px_rgba(255,90,31,0.6)]" />
            <div className="absolute inset-y-0 right-0 flex w-[40%] items-center justify-end pr-1.5 text-white/35"><Lock className="size-3" /></div>
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] text-white/40"><span>00:00</span><span>01:00</span></div>
        </div>
        <p className={cn("flex items-center gap-1.5 text-xs text-[#FFB08A]")}><Sparkles className="size-3.5" aria-hidden /> Only the change is sent — with everything else marked locked.</p>
      </div>
    </div>
  );
}
