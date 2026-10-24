"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Lock, Palette, UploadCloud, Activity, PackageCheck } from "lucide-react";

export type BoosterTab = "style" | "uploads" | "progress" | "completed";

const TABS: { id: BoosterTab; label: string; icon: typeof Lock }[] = [
  { id: "style", label: "Style test", icon: Palette },
  { id: "uploads", label: "Uploads", icon: UploadCloud },
  { id: "progress", label: "Progress", icon: Activity },
  { id: "completed", label: "Completed", icon: PackageCheck },
];

/** Section switcher for BOOSTER. Remembers the open section in the URL hash. */
export function BoosterTabs({
  initial,
  locked,
  badges,
  panels,
}: {
  initial: BoosterTab;
  locked: boolean;
  badges: Partial<Record<BoosterTab, string | number>>;
  panels: Record<BoosterTab, ReactNode>;
}) {
  const [tab, setTab] = useState<BoosterTab>(initial);

  useEffect(() => {
    const sync = () => {
      const h = location.hash.slice(1) as BoosterTab;
      if (TABS.some((t) => t.id === h)) setTab(h);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const go = (t: BoosterTab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
  };

  return (
    <div>
      <div role="tablist" aria-label="BOOSTER sections" className="no-scrollbar -mx-1 mb-6 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {TABS.map((t) => {
          const active = tab === t.id;
          const isLocked = locked && t.id === "uploads";
          return (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={active}
              aria-controls={`panel-${t.id}`}
              onClick={() => go(t.id)}
              className={`relative inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[13.5px] font-medium transition-all duration-300 ${active ? "bg-ink text-white shadow-[0_10px_24px_-12px_rgba(11,11,13,0.6)]" : "bg-white text-ink/70 hairline hover:text-ink"}`}
            >
              {isLocked ? <Lock className="h-4 w-4" /> : <t.icon className="h-4 w-4" />}
              {t.label}
              {badges[t.id] !== undefined && (
                <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${active ? "bg-white/15" : "bg-mist"}`}>{badges[t.id]}</span>
              )}
            </button>
          );
        })}
      </div>
      {TABS.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={tab !== t.id}>
          {tab === t.id && panels[t.id]}
        </div>
      ))}
    </div>
  );
}
