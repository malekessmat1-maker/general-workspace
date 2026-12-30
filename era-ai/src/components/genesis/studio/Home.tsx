"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Fingerprint, Lock, Sparkles, Film } from "lucide-react";
import { ButtonLink, Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { cn } from "@/lib/cn";
import { ConfirmButton } from "./ConfirmButton";
import { filmOf, together } from "./films";
import { StatusPanel } from "./StatusPanel";
import { engine, fileUrl, WORKING, type Deleted, type Status, type Style, type Summary } from "./engine";
import { says } from "./styles";

const LABEL: Record<Summary["state"], string> = {
  created: "Waiting to start", analyzing: "Watching your footage", planning: "Planning", generating: "Making extras", rendering: "Drawing",
  reviewing: "Ready to review", completed: "Exported", failed: "Stopped with a problem", cancelled: "Cancelled",
};

function Entry({ href, icon, name, line, off }: { href: string; icon: React.ReactNode; name: string; line: string; off?: string }) {
  const inner = (
    <>
      <span className={cn("flex size-11 items-center justify-center rounded-full", off ? "bg-surface text-muted" : "bg-accent text-on-accent")}>{icon}</span>
      <span className="mt-6 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight">
        {name}
        {off ? null : <ArrowRight aria-hidden className="size-5 transition-transform duration-[var(--dur-slow)] group-hover:translate-x-1" />}
      </span>
      <span className="mt-2 text-sm text-muted">{line}</span>
      {off ? (
        <span className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full border border-line px-3 py-1 text-xs text-muted">
          <Lock aria-hidden className="size-3" /> {off}
        </span>
      ) : null}
    </>
  );
  const box = "group flex min-h-56 flex-col rounded-[var(--radius-lg)] border p-6";
  return off ? (
    <div className={cn(box, "border-line")} aria-disabled="true">{inner}</div>
  ) : (
    <Link href={href} className={cn(box, "border-line-strong bg-raised transition-colors hover:border-accent")}>{inner}</Link>
  );
}

function Poster({ p }: { p: Summary }) {
  const [none, setNone] = useState(false);
  const has = !none && (p.state === "reviewing" || p.state === "completed");
  return (
    <span className="relative block aspect-[4/5] overflow-hidden rounded-t-[var(--radius-md)] bg-[var(--screen)]">
      {has ? (
        // eslint-disable-next-line @next/next/no-img-element -- a private still served by the engine per account
        <img src={fileUrl(`projects/${p.project_id}/poster`)} alt="" loading="lazy" className="size-full object-cover" onError={() => setNone(true)} />
      ) : (
        <span className="flex size-full items-center justify-center text-[var(--screen-ink)] opacity-70">
          <Film aria-hidden className="size-7" />
        </span>
      )}
    </span>
  );
}

/** The editor's home: three ways to start, the customer's edits, their style, and what works right now. */
export function GenesisHome() {
  const [status, setStatus] = useState<Status | null | "down">(null);
  const [projects, setProjects] = useState<Summary[] | null>(null);
  const [deleted, setDeleted] = useState<Deleted[]>([]);
  const [styles, setStyles] = useState<Style[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [s, p, d, y] = await Promise.all([
      engine<Status>("status"), engine<Summary[]>("projects"), engine<Deleted[]>("projects?deleted=true"), engine<Style[]>("styles"),
    ]);
    setStatus(s.ok ? s.data : "down");
    if (p.ok) setProjects([...p.data].sort((a, b) => b.updated_at - a.updated_at));
    else if (p.status === 401) setMessage(p.error);
    if (d.ok) setDeleted(d.data);
    if (y.ok) setStyles(y.data);
  }, []);
  const quick = status === "down" || (projects ?? []).some((p) => WORKING.has(p.state));
  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const t = setInterval(() => (quick || !document.hidden) && void load(), quick ? 4000 : 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load, quick]);

  async function act(path: string, method: "POST" | "DELETE", said: string) {
    const r = await engine(path, method, method === "POST" ? {} : undefined);
    setMessage(r.ok ? said : r.error);
    void load();
  }

  const live = status && status !== "down" ? status : null;
  const mine = styles.filter((s) => s.enabled && !s.every_film && says(s).length);
  const main = mine.find((s) => s.for_new_films) ?? mine[0];
  const reference = live?.features.reference;

  return (
    <div>
      <header>
        <Eyebrow code="00:00">Era editor</Eyebrow>
        <h1 className="t-h1 mt-5">What are we making?</h1>
      </header>

      <section aria-label="Ways to start" className="mt-10 grid gap-4 md:grid-cols-3">
        <Entry href="/genesis/new" icon={<Sparkles aria-hidden className="size-5" />} name="Era Autopilot" line="Drop your footage, say what you want, get a finished edit you can change by asking." />
        <Entry
          href="/genesis/style" icon={<Fingerprint aria-hidden className="size-5" />} name="Era DNA"
          line={main ? `Your style is on: ${main.name}. See it, change it, or add another.` : "Pick between pairs of clips from your own video. Every edit then starts from your taste."}
        />
        <Entry
          href="/genesis/new?mode=reference" icon={<Film aria-hidden className="size-5" />} name="Edit from Reference"
          line="Show a video you love and get your footage cut the way it is." off={reference?.available ? undefined : live ? (reference?.why ?? "Not finished yet") : "One moment"}
        />
      </section>

      {message ? <p role="status" className="mt-6 text-sm text-ink-2">{message}</p> : null}

      <section aria-labelledby="edits" className="mt-16">
        <div className="flex items-end justify-between gap-4">
          <h2 id="edits" className="t-h3">Your edits</h2>
          {projects?.length ? <ButtonLink href="/genesis/new" variant="outline">New edit</ButtonLink> : null}
        </div>
        {projects === null ? (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" role="status" aria-label="Loading your edits">
            {[0, 1, 2].map((k) => <div key={k} className="skeleton aspect-[4/6] rounded-[var(--radius-md)]" />)}
          </div>
        ) : projects.length === 0 ? (
          <p className="mt-4 max-w-prose text-muted">Nothing here yet. Your edits appear here with every version you make.</p>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" data-testid="projects">
            {projects.map((p) => (
              <li key={p.project_id}>
                <Link href={`/genesis/${p.project_id}`} className="block rounded-[var(--radius-md)] border border-line transition-colors hover:border-line-strong">
                  <Poster p={p} />
                  <span className="block p-3">
                    <span className="block truncate text-sm font-medium" dir="auto">{p.instruction || "Automatic edit"}</span>
                    <span className="mt-1 block text-xs text-muted"><bdi>{(p.state === "failed" && p.why) || LABEL[p.state]}</bdi>{p.version > 1 ? ` · version ${p.version}` : ""}{together(projects, p.project_id).length ? ` · film ${filmOf(p.project_id).n}` : ""}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {deleted.length ? (
        <details className="mt-10">
          <summary className="cursor-pointer text-sm text-muted hover:text-ink">Recently deleted ({deleted.length})</summary>
          <ul className="mt-4 divide-y divide-line border-y border-line" data-testid="deleted">
            {deleted.map((d) => (
              <li key={d.project_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium" dir="auto">{d.instruction || "Automatic edit"}</span>
                  <span className="text-xs text-muted">Can be restored until {new Date(d.restorable_until * 1000).toLocaleDateString()}</span>
                </span>
                <span className="flex gap-2">
                  <Button variant="outline" onClick={() => void act(`projects/${d.project_id}/restore`, "POST", "Restored.")}>Restore</Button>
                  <ConfirmButton ask="Delete for good" onConfirm={() => void act(`projects/${d.project_id}?purge=true`, "DELETE", "Deleted for good, with its videos.")}>
                    Delete now
                  </ConfirmButton>
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <section aria-labelledby="works" className="mt-16 border-t border-line pt-8">
        <h2 id="works" className="t-h3 mb-6">What works right now</h2>
        <StatusPanel status={status} />
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          {live?.features.own_media?.available ? <Link href="/genesis/library" className="underline underline-offset-4 hover:text-ink">Your photos and clips</Link> : null}
          {live?.features.names?.available ? <Link href="/genesis/words" className="underline underline-offset-4 hover:text-ink">Your names and words</Link> : null}
          <Link href="/genesis/voice" className="underline underline-offset-4 hover:text-ink">Voices and permissions</Link>
          {live?.compare ? <Link href="/genesis/vote" className="underline underline-offset-4 hover:text-ink">Private comparisons: which edit is better?</Link> : null}
        </p>
      </section>
    </div>
  );
}
