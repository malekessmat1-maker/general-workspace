import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EpochStudio } from "@/components/epoch-studio/EpochStudio";
import { studioEnabled, studioRequestAccess } from "@/lib/epoch-studio";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata {
  if (!studioEnabled()) return { title: "Page not found", robots: { index: false, follow: false } };
  return { title: "Epoch Studio (local test)", robots: { index: false, follow: false } };
}

export default async function EpochStudioPage() {
  const access = await studioRequestAccess();
  if (access === "login") redirect("/login?next=/epoch-studio");
  if (access !== "ok") notFound();
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <header className="mb-8">
        <h1 className="t-h1">Epoch Studio</h1>
        <p className="t-lead mt-4">
          Local test bench. Upload a narrated video or a voice recording; Epoch plans every moment, draws it, checks it and
          assembles the finished video on this computer.
        </p>
      </header>
      <EpochStudio />
    </div>
  );
}
