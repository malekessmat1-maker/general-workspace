import { Check } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { ButtonLink } from "@/components/ui/Button";

const SWATCHES = ["#FF5A1F", "#14172B", "#FFD400", "#FFFFFF"];
const POINTS = [
  "Your logo and colours are saved to your account — set them up once.",
  "Captions, name tags and graphics use your colours and fonts in every edit.",
  "Every edit ends on an animated reveal of your logo.",
  "Change the kit any time in Settings; the next edit uses it.",
];

/**
 * "Upload your logo once": the brand kit (Settings → Brand kit). The visual is a code-drawn illustration of an end
 * card, labelled as one, not a render.
 */
export function BrandKitSection() {
  return (
    <section id="brand-kit" aria-labelledby="brand-kit-title" className="defer-render section-y scroll-mt-16 border-t border-line bg-surface">
      <div className="container-era grid items-center gap-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-6">
          <Eyebrow>Brand kit</Eyebrow>
          <h2 id="brand-kit-title" className="t-h2 mt-5">
            Upload your logo once. Every video <span className="font-serif font-normal italic tracking-[-0.03em] text-accent-ink [font-variation-settings:normal]">on brand.</span>
          </h2>
          <p className="t-lead mt-5 max-w-xl text-ink-2">Add your logo, colours and fonts to your brand kit. From then on, every edit Era makes looks like yours and ends on your logo.</p>
          <ul className="mt-8 grid gap-3">
            {POINTS.map((p) => (
              <li key={p} className="flex gap-3 text-ink-2">
                <Check className="mt-1 size-4 shrink-0 text-accent-ink" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <ButtonLink href="/settings?tab=brand" variant="outline" arrow>
              Set up your brand kit
            </ButtonLink>
          </div>
        </Reveal>

        <Reveal className="lg:col-span-6" delay={0.1}>
          <figure className="mx-auto flex max-w-md items-end justify-center gap-5">
            {/* The kit */}
            <div className="w-40 shrink-0 rounded-[var(--radius-lg)] border border-line bg-raised p-4 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.6)]">
              <p className="t-label text-muted">Brand kit</p>
              <div className="mt-3 flex size-12 items-center justify-center rounded-xl border border-dashed border-line-strong font-display text-xs font-bold text-ink-2">LOGO</div>
              <div className="mt-3 flex gap-1.5">
                {SWATCHES.map((c) => (
                  <span key={c} className="size-6 rounded-md ring-1 ring-line" style={{ background: c }} />
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">Montserrat · Inter</p>
            </div>
            {/* The end card */}
            <div className="relative aspect-[9/16] w-48 overflow-hidden rounded-[22px] bg-[#14172B] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.8)] ring-1 ring-white/10">
              <div className="absolute inset-x-0 top-[12%] mx-auto w-[78%] rounded-lg bg-[#FF5A1F] px-2 py-1.5 text-center font-display text-[11px] font-extrabold uppercase tracking-tight text-white">Name tag in your colours</div>
              <div className="brand-reveal absolute left-1/2 top-1/2 flex size-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl bg-white font-display text-sm font-bold text-[#14172B]">LOGO</div>
              <p className="absolute inset-x-0 bottom-[12%] text-center text-[11px] font-semibold text-[#FFD400]">The final frame: your logo</p>
            </div>
          </figure>
          <p className="mt-4 text-center text-xs text-muted">Illustration</p>
        </Reveal>
      </div>
    </section>
  );
}
