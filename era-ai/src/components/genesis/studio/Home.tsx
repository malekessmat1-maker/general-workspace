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
import { day, says } from "./styles";
import { useSay, useTongue } from "./Room";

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
        {off ? null : <ArrowRight aria-hidden className="size-5 transition-transform duration-[var(--dur-slow)] group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1" />}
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
  const L = useSay();
  const tongue = useTongue();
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
        <Eyebrow code="00:00">{L("Era editor")}</Eyebrow>
        <h1 className="t-h1 mt-5">{L("What are we making?")}</h1>
      </header>

      <section aria-label={L("Ways to start")} className="mt-10 grid gap-4 md:grid-cols-3">
        <Entry href="/genesis/new" icon={<Sparkles aria-hidden className="size-5" />} name="Era Autopilot" line={L("Drop your footage, say what you want, get a finished edit you can change by asking.")} />
        <Entry
          href="/genesis/style" icon={<Fingerprint aria-hidden className="size-5" />} name="Era DNA"
          line={main ? L("Your style is on: {0}. See it, change it, or add another.", main.name) : L("Pick between pairs of clips from your own video. Every edit then starts from your taste.")}
        />
        <Entry
          href="/genesis/new?mode=reference" icon={<Film aria-hidden className="size-5" />} name="Edit from Reference"
          line={L("Show a video you love and get your footage cut the way it is.")} off={reference?.available ? undefined : live ? L(reference?.why ?? "Not finished yet") : L("One moment")}
        />
      </section>

      {message ? <p role="status" className="mt-6 text-sm text-ink-2">{L(message)}</p> : null}

      <section aria-labelledby="edits" className="mt-16">
        <div className="flex items-end justify-between gap-4">
          <h2 id="edits" className="t-h3">{L("Your edits")}</h2>
          {projects?.length ? <ButtonLink href="/genesis/new" variant="outline">{L("New edit")}</ButtonLink> : null}
        </div>
        {projects === null ? (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" role="status" aria-label={L("Loading your edits")}>
            {[0, 1, 2].map((k) => <div key={k} className="skeleton aspect-[4/6] rounded-[var(--radius-md)]" />)}
          </div>
        ) : projects.length === 0 ? (
          <p className="mt-4 max-w-prose text-muted">{L("Nothing here yet. Your edits appear here with every version you make.")}</p>
        ) : (
          <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" data-testid="projects">
            {projects.map((p) => (
              <li key={p.project_id}>
                <Link href={`/genesis/${p.project_id}`} className="block rounded-[var(--radius-md)] border border-line transition-colors hover:border-line-strong">
                  <Poster p={p} />
                  <span className="block p-3">
                    <span className="block truncate text-sm font-medium" dir="auto">{p.instruction || L("Automatic edit")}</span>
                    <span className="mt-1 block text-xs text-muted"><bdi>{(p.state === "failed" && p.why) || L(LABEL[p.state])}</bdi>{p.version > 1 ? ` · ${L("version {0}", p.version)}` : ""}{together(projects, p.project_id).length ? ` · ${L("film {0}", filmOf(p.project_id).n)}` : ""}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {deleted.length ? (
        <details className="mt-10">
          <summary className="cursor-pointer text-sm text-muted hover:text-ink">{L("Recently deleted ({0})", deleted.length)}</summary>
          <ul className="mt-4 divide-y divide-line border-y border-line" data-testid="deleted">
            {deleted.map((d) => (
              <li key={d.project_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium" dir="auto">{d.instruction || L("Automatic edit")}</span>
                  <span className="text-xs text-muted">{L("Can be restored until {0}", day(d.restorable_until, tongue))}</span>
                </span>
                <span className="flex gap-2">
                  <Button variant="outline" onClick={() => void act(`projects/${d.project_id}/restore`, "POST", "Restored.")}>{L("Restore")}</Button>
                  <ConfirmButton ask={L("Delete for good")} onConfirm={() => void act(`projects/${d.project_id}?purge=true`, "DELETE", "Deleted for good, with its videos.")}>
                    {L("Delete now")}
                  </ConfirmButton>
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <section aria-labelledby="works" className="mt-16 border-t border-line pt-8">
        <h2 id="works" className="t-h3 mb-6">{L("What works right now")}</h2>
        <StatusPanel status={status} />
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          {live?.features.own_media?.available ? <Link href="/genesis/library" className="underline underline-offset-4 hover:text-ink">{L("Your photos and clips")}</Link> : null}
          {live?.features.names?.available ? <Link href="/genesis/words" className="underline underline-offset-4 hover:text-ink">{L("Your names and words")}</Link> : null}
          <Link href="/genesis/voice" className="underline underline-offset-4 hover:text-ink">{L("Voices and permissions")}</Link>
          {live?.compare ? <Link href="/genesis/vote" className="underline underline-offset-4 hover:text-ink">{L("Private comparisons: which edit is better?")}</Link> : null}
        </p>
      </section>
    </div>
  );
}
