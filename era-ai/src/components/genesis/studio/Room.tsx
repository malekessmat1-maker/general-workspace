"use client";

import { createContext, Fragment, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { isArabic } from "./language";
import { KEPT_IN, say, tongueOf, type Tongue } from "./say";

const listeners = new Set<() => void>();
const listen = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const kept = () => /(?:^|;\s*)era_editor_language=([^;]*)/.exec(document.cookie)?.[1] ?? null;
function keep(value: string | null) {
  document.cookie = `${KEPT_IN}=${value ?? ""}; path=/; max-age=${value ? 31_536_000 : 0}; samesite=lax`;
  listeners.forEach((f) => f());
}

/** Somebody sent a request: the pages go on in the language it is written in, unless they pressed one themselves. */
export function wroteIn(request: string) {
  const now = kept();
  if (now === "ar" || now === "en" || !/\p{L}/u.test(request)) return;
  keep(isArabic(request) ? "ar?" : null);
}

const Language = createContext<Tongue>("en");
export const useTongue = () => useContext(Language);

/** `L("Undo")`: a sentence of the page in the customer's language. Outside a room it is the English one. */
export function useSay() {
  const tongue = useTongue();
  return useMemo(() => (key: string, ...values: (string | number)[]) => say(tongue, key, ...values), [tongue]);
}

/** The same where a value is more than text: `<Say k="Starts from {0}" v={[<bdi>…</bdi>]} />`. */
export function Say({ k, v }: { k: string; v: ReactNode[] }) {
  return useSay()(k).split(/(\{\d\})/).map((x, n) => <Fragment key={n}>{/^\{\d\}$/.test(x) ? v[Number(x[1])] : x}</Fragment>);
}

/** A page of the editor, in the customer's language, with the switch to the other one. `first` is what the server read. */
export function Room({ first, className, children }: { first: Tongue; className?: string; children: ReactNode }) {
  const tongue = useSyncExternalStore(listen, () => tongueOf(kept(), navigator.language), () => first);
  return (
    <Language.Provider value={tongue}>
      <div lang={tongue} dir={tongue === "ar" ? "rtl" : "ltr"} className={cn("relative", className)} data-testid="room" data-language={tongue}>
        <div role="group" aria-label={tongue === "ar" ? "لغة الصفحة" : "Language of the page"} className="absolute end-[clamp(1rem,0.4rem+2.6vw,2.5rem)] top-8 flex md:top-12 text-sm">
          {([["ar", "العربية"], ["en", "English"]] as const).map(([id, name]) => (
            <button
              key={id} type="button" lang={id} aria-pressed={tongue === id} onClick={() => keep(id)}
              className={cn("min-h-9 rounded-full px-3", tongue === id ? "text-ink underline decoration-accent decoration-2 underline-offset-4" : "text-muted hover:text-ink")}
            >
              {name}
            </button>
          ))}
        </div>
        {children}
      </div>
    </Language.Provider>
  );
}
