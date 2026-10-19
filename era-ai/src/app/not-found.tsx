import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="container-era flex min-h-[60vh] flex-col justify-center py-20">
      <p className="t-label text-accent-ink">404 — Frame missing</p>
      <h1 className="t-h1 mt-5 max-w-3xl">This shot didn’t make the final cut.</h1>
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
  );
}
