import type { Metadata } from "next";
import { Suspense } from "react";
import { TemplateLibrary } from "@/components/templates/TemplateLibrary";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { templateCategories, templates } from "@/content/templates";

export const metadata: Metadata = {
  title: "Template library",
  description: `${templates.length} distinct video templates across ${templateCategories.length} fields — podcasts, ads, beauty, events, finance, news, music, sports, gaming and more.`,
  alternates: { canonical: "/templates" },
};

export default function TemplatesPage() {
  return (
    <div className="container-era pb-24 pt-12 md:pt-16">
      <header className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Eyebrow code="—">Template library</Eyebrow>
          <h1 className="t-headline mt-5">Start from a finished composition.</h1>
        </div>
        <p className="t-lead lg:col-span-5">
          {templates.length} templates, each a different layout, type treatment and motion — no recoloured copies. Pick one and it travels into your Style Test brief.
        </p>
      </header>
      <Suspense>
        <TemplateLibrary />
      </Suspense>
    </div>
  );
}
