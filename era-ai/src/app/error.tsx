"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-era flex min-h-[60vh] flex-col justify-center py-20">
      <p className="t-label text-accent-ink">Render error</p>
      <h1 className="t-h1 mt-5 max-w-3xl">Something dropped a frame.</h1>
      <p className="t-lead mt-6 max-w-xl">An unexpected error stopped this page from loading. Try again — your saved style is safe on this device.</p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/" size="lg" variant="outline">
          Back to home
        </ButtonLink>
      </div>
    </div>
  );
}
