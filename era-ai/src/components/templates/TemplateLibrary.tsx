"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Film, Sparkles } from "lucide-react";
import { type MotionTypeId, motionTypes } from "@/content/motion";
import { type TemplateCategoryId, getTemplateCategory, templateCategories, templates } from "@/content/templates";
import { cn } from "@/lib/cn";
import { TemplatePreview } from "./TemplatePreview";

/**
 * Browsable library. Filters (field and motion type) are kept in the URL so
 * links from the homepage land on the right category. Counts are computed
 * from the same data that renders the grid.
 */
export function TemplateLibrary() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const rawCat = params.get("category");
  const category: TemplateCategoryId | "all" = templateCategories.some((c) => c.id === rawCat) ? (rawCat as TemplateCategoryId) : "all";
  const rawType = params.get("type");
  const type: MotionTypeId | "all" = motionTypes.some((t) => t.id === rawType) ? (rawType as MotionTypeId) : "all";
  const [hovered, setHovered] = useState<string | null>(null);
  const fields = useRef<HTMLUListElement>(null);

  // On narrow screens the field list scrolls sideways; keep the active field visible.
  useEffect(() => {
    fields.current?.querySelector<HTMLElement>("[aria-current='true']")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [category]);

  const set = (key: "category" | "type", value: string) => {
    const next = new URLSearchParams(params);
    if (value === "all") next.delete(key);
    else next.set(key, value);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const byType = type === "all" ? templates : templates.filter((t) => t.types.includes(type));
  const list = category === "all" ? byType : byType.filter((t) => t.category === category);
  const counts = new Map(templateCategories.map((c) => [c.id, byType.filter((t) => t.category === c.id).length]));

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <nav aria-label="Template fields">
          <p className="t-label mb-3 text-muted">Field</p>
          <ul ref={fields} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0">
            {[{ id: "all" as const, name: "All fields", count: byType.length }, ...templateCategories.map((c) => ({ ...c, count: counts.get(c.id) ?? 0 }))].map((c) => (
              <li key={c.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => set("category", c.id)}
                  aria-current={category === c.id ? "true" : undefined}
                  disabled={c.count === 0}
                  className={cn(
                    "flex w-full items-center justify-between gap-4 rounded-full border px-4 py-2 text-left text-sm transition-colors disabled:opacity-40 lg:rounded-[var(--radius-sm)] lg:border-transparent lg:px-3",
                    category === c.id ? "border-accent bg-accent text-on-accent" : "border-line-strong text-ink-2 hover:bg-surface hover:text-ink",
                  )}
                >
                  <span className="whitespace-nowrap">{c.name}</span>
                  <span className={cn("font-mono text-[11px]", category === c.id ? "text-on-accent/70" : "text-muted")}>{c.count}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <fieldset className="mt-8">
          <legend className="t-label mb-3 text-muted">Motion type</legend>
          <div className="flex flex-wrap gap-2">
            {[{ id: "all" as const, name: "Any" }, ...motionTypes.map((t) => ({ id: t.id, name: t.name }))].map((t) => (
              <label key={t.id} className={cn("inline-flex h-9 cursor-pointer items-center rounded-full border px-3 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]", type === t.id ? "border-ink bg-ink text-bg" : "border-line-strong hover:border-ink")}>
                <input type="radio" name="template-type" className="sr-only" checked={type === t.id} onChange={() => set("type", t.id)} />
                {t.name}
              </label>
            ))}
          </div>
        </fieldset>
      </aside>

      <div>
        <p className="mb-5 text-sm text-muted" aria-live="polite">
          {list.length} {list.length === 1 ? "template" : "templates"}
          {category !== "all" ? ` in ${getTemplateCategory(category).name}` : ""}
          {type !== "all" ? ` · ${motionTypes.find((t) => t.id === type)!.name}` : ""}
        </p>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-4">
          {list.map((t) => (
            <li key={t.id} onPointerEnter={() => setHovered(t.id)} onPointerLeave={() => setHovered(null)} className="group flex flex-col">
              <div className="overflow-hidden rounded-[var(--radius-md)] border border-line transition-shadow duration-300 group-hover:shadow-[var(--shadow-lift)]">
                <TemplatePreview template={t} playing={hovered === t.id} ratio="4/5" />
              </div>
              <div className="mt-3 flex flex-1 flex-col">
                <div className="flex items-center gap-2 text-xs text-muted">
                  {t.media === "footage" ? <Film className="size-3.5" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
                  <span>{t.media === "footage" ? (t.motionOnly ? "Motion-only sample" : "Sample edit · stock footage") : "Full-motion graphic"}</span>
                </div>
                <h2 className="mt-1.5 font-medium leading-snug">{t.name}</h2>
                <p className="mt-1 text-sm leading-snug text-muted">{t.description}</p>
                <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
                  {getTemplateCategory(t.category).name} · {motionTypes.filter((m) => t.types.includes(m.id)).map((m) => m.name).join(" + ")}
                </p>
                <Link
                  href={`/style-lab?template=${t.id}`}
                  onFocus={() => setHovered(t.id)}
                  onBlur={() => setHovered(null)}
                  className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
                >
                  Use this template <ArrowRight className="size-3.5" aria-hidden />
                  <span className="sr-only">: {t.name}</span>
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
