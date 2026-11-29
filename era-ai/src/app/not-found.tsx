import Image from "next/image";
import { REEL_MIXED, reelPoster } from "@/components/home/cinema/reel";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="relative -mt-[68px] flex min-h-dvh flex-col justify-center overflow-hidden">
      <div aria-hidden className="absolute inset-y-[-10%] right-[-10%] grid w-[62%] rotate-[-6deg] grid-cols-4 gap-3 opacity-30 [mask-image:linear-gradient(90deg,transparent,#000_50%)]">
        {REEL_MIXED.slice(0, 12).map((id) => (
          <div key={id} className="relative aspect-[9/16] overflow-hidden rounded-[var(--radius-md)]">
            <Image src={reelPoster(id)} alt="" fill sizes="16vw" className="object-cover" />
          </div>
        ))}
      </div>
      <div className="container-era relative py-28">
        <p className="t-label text-accent-ink">404 · 00:00:04:04 · Frame missing</p>
        <h1 className="t-display mt-6 max-w-[12ch]">This shot didn’t make the cut.</h1>
        <p className="t-lead mt-6 max-w-xl">The page you’re looking for has moved or never existed. Here’s where most people head next.</p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/" size="lg" arrow>
            Back to home
          </ButtonLink>
          <ButtonLink href="/style-lab" size="lg" variant="outline">
            Take the style test
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
