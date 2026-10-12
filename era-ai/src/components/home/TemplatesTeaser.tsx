"use client";

import Link from "next/link";
import { useState } from "react";
import { TemplatePreview } from "@/components/templates/TemplatePreview";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { getTemplate, getTemplateCategory, templateCategories, templates } from "@/content/templates";

/** Eight genuinely different compositions from eight fields. */
const picks = ["breaking-package", "lyric-ring", "save-the-date", "growth-bars", "before-after", "versus", "film-title", "speaker-lower-third"].map((id) => getTemplate(id)!);

export function TemplatesTeaser() {
  const [hovered, setHovered] = useState<string | null>(null);
  return (
    <section id="templates" aria-labelledby="templates-title" className="section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <SectionHeader
          id="templates-title"
          code="04"
          eyebrow="Templates"
          title="Distinct starting points, not recolours."
          lead={`${templates.length} templates across ${templateCategories.length} fields. Each one is a different composition — layout, type and motion — that adapts to your palette.`}
        />
        <ul className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-4">
          {picks.map((t) => (
            <li key={t.id} onPointerEnter={() => setHovered(t.id)} onPointerLeave={() => setHovered(null)}>
              <Link href={`/templates?category=${t.category}`} className="group block" onFocus={() => setHovered(t.id)} onBlur={() => setHovered(null)}>
                <div className="overflow-hidden rounded-[var(--radius-md)] transition-shadow duration-300 group-hover:shadow-[var(--shadow-lift)]">
                  <TemplatePreview template={t} playing={hovered === t.id} ratio="4/5" />
                </div>
                <p className="mt-3 font-medium">{t.name}</p>
                <p className="text-sm text-muted">{getTemplateCategory(t.category).name}</p>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <ButtonLink href="/templates" variant="outline" arrow>
            Open the template library
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
