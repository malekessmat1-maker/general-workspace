"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Loader2, Share } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useSay } from "./Room";

/** Can this device hand a film to its own sheet (Save Video, Instagram, WhatsApp)? Only asked on touch screens: a computer keeps the plain download. */
function takesFilms(): boolean {
  try {
    return matchMedia("(pointer: coarse)").matches && navigator.canShare({ files: [new File([""], "film.mp4", { type: "video/mp4" })] });
  } catch {
    return false; // a browser that knows nothing of this
  }
}
const never = () => () => {};

const SAYS = { idle: "Save to phone", getting: "Getting the film", ready: "Tap to save it", failed: "Try again" } as const;

/**
 * On a phone a download ends in a folder of files, where Instagram does not look. This button brings the finished film to the phone's own sheet
 * ("Save Video"). The film has to be on the phone first, and a phone opens its sheet only right after a tap: when the film took longer than that,
 * the button asks for one more tap.
 */
export function ToPhone({ src, name }: { src: string; name: string }) {
  const L = useSay();
  const can = useSyncExternalStore(never, takesFilms, () => false);
  const [state, setState] = useState<keyof typeof SAYS>("idle");
  const film = useRef<File | null>(null);
  if (!can) return null;

  const tap = async () => {
    try {
      if (!film.current) {
        setState("getting");
        const got = await fetch(src);
        if (!got.ok) throw new Error(String(got.status));
        film.current = new File([await got.blob()], name, { type: "video/mp4" });
      }
    } catch {
      return setState("failed");
    }
    setState("ready"); // the sheet closed without saving, or too late for it: the next tap opens it again at once
    await navigator.share({ files: [film.current] }).catch(() => {});
  };

  return (
    <Button variant="outline" disabled={state === "getting"} onClick={() => void tap()} data-testid="to-phone" data-state={state} aria-live="polite">
      {state === "getting" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Share aria-hidden className="size-4" />} {L(SAYS[state])}
    </Button>
  );
}
