"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-era flex min-h-[60vh] flex-col justify-center py-20">
      <p className="t-label text-muted">Error</p>
      <h1 className="t-h1 mt-5 max-w-3xl">Something went wrong.</h1>
      <p className="t-lead mt-6 max-w-xl">This page didn’t load. Try again. Your projects and credits are safe.</p>
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button size="lg" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/" size="lg" variant="ghost">
          Back to home
        </ButtonLink>
      </div>
    </div>
  );
}
