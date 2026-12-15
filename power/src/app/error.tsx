"use client";

import { useEffect } from "react";
import Link from "next/link";

/** Any unexpected client error lands here instead of Next's blank "Application error" screen. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5">
      <div className="w-full max-w-md rounded-[28px] bg-white p-8 text-center card-shadow hairline">
        <p className="eyebrow text-crimson">Something glitched</p>
        <h1 className="display mt-3 text-[34px]">Let&apos;s try that again</h1>
        <p className="mt-3 text-[14px] text-stone">A part of the page failed to load. Reloading usually fixes it.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" onClick={() => (reset(), location.reload())} className="h-12 rounded-full bg-ink px-6 text-[14px] font-medium text-white">
            Reload
          </button>
          <Link href="/" className="grid h-12 place-items-center rounded-full px-6 text-[14px] font-medium hairline">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
