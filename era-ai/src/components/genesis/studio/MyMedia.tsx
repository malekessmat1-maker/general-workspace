"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ImagePlus, Play } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { ConfirmButton } from "./ConfirmButton";
import { addOwn, clock, engine, fileUrl, wordsFromName, type OwnItem, type OwnList } from "./engine";
import { Say, useSay } from "./Room";

const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,.jpg,.jpeg,.png,.webp,.mp4,.m4v,.mov,.webm";

/** The customer's own photos and clips: what is there, what was just chosen, and what is on its way. */
export function useOwnMedia() {
  const [list, setList] = useState<OwnList | null | "off">(null);
  const [chosen, setChosen] = useState<File[]>([]);
  const [sending, setSending] = useState<{ name: string; share: number; left: number } | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [fresh, setFresh] = useState<string[]>([]);
  const stop = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    const r = await engine<OwnList>("media");
    if (r.ok) setList(r.data);
    else if (r.status === 404) setList("off");
    else setProblems([r.error]);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(t);
      stop.current?.abort();
    };
  }, [load]);

  const put = useCallback((item: OwnItem) => {
    setList((l) => (l && l !== "off" ? { ...l, items: [item, ...l.items.filter((i) => i.media_id !== item.media_id)] } : l));
  }, []);

  const say = useCallback(async (id: string, description: string) => {
    const r = await engine<OwnItem>(`media/${id}`, "PATCH", { description });
    if (r.ok) setList((l) => (l && l !== "off" ? { ...l, items: l.items.map((i) => (i.media_id === id ? r.data : i)) } : l));
    return r.ok ? null : r.error;
  }, []);

  const send = useCallback(async () => {
    const files = chosen;
    setChosen([]);
    setProblems([]);
    stop.current = new AbortController();
    const wrong: string[] = [];
    for (const [k, f] of files.entries()) {
      setSending({ name: f.name, share: 0, left: files.length - k });
      const r = await addOwn(f, (sent) => setSending({ name: f.name, share: Math.min(1, sent / Math.max(1, f.size)), left: files.length - k }), stop.current.signal);
      if (r.ok) {
        put(r.data);
        setFresh((all) => [r.data.media_id, ...all.filter((i) => i !== r.data.media_id)]);
        const words = r.data.description ? "" : wordsFromName(f.name);
        if (words) await say(r.data.media_id, words);
      } else if (r.status === -1) break;
      else wrong.push(`${f.name}: ${r.error}`);
    }
    setSending(null);
    setProblems(wrong);
  }, [chosen, put, say]);

  const remove = useCallback(async (id: string) => {
    const r = await engine(`media/${id}`, "DELETE");
    if (!r.ok) return setProblems([r.error]);
    setList((l) => (l && l !== "off" ? { ...l, items: l.items.filter((i) => i.media_id !== id) } : l));
  }, []);

  return { list, chosen, choose: setChosen, sending, problems, fresh, send, say, remove };
}
export type Own = ReturnType<typeof useOwnMedia>;

function Words({ item, onSay }: { item: OwnItem; onSay: Own["say"] }) {
  const L = useSay();
  const [text, setText] = useState(item.description);
  const [state, setState] = useState<"" | "saving" | "saved" | { error: string }>("");
  const id = `words-${item.media_id}`;
  // words that came from the file's name arrive after the picture
  const [seen, setSeen] = useState(item.description);
  if (seen !== item.description) {
    setSeen(item.description);
    setText(item.description);
  }
  async function save() {
    if (text.trim() === item.description) return;
    setState("saving");
    const error = await onSay(item.media_id, text.trim());
    setState(error ? { error } : "saved");
  }
  return (
    <div className="p-3">
      <label htmlFor={id} className="text-sm font-medium">{L("What is in it?")}</label>
      <input
        id={id} value={text} dir={text ? "auto" : undefined} maxLength={300} placeholder={L("Our first oven, 2019")} aria-describedby={`${id}-hint`}
        onChange={(e) => {
          setText(e.target.value);
          setState("");
        }}
        onBlur={() => void save()}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          void save();
        }}
        className="mt-1.5 h-11 w-full rounded-[var(--radius-md)] border border-line-strong bg-raised px-3 text-base sm:text-sm placeholder:text-muted"
      />
      {typeof state === "object" ? <p role="alert" className="field-error">{L(state.error)}</p> : null}
      <p id={`${id}-hint`} className="mt-2 text-xs text-muted" aria-live="polite">
        {state === "saving" ? L("Saving.") : item.shown_for.length ? <Say k="Shown when you say: {0}" v={[<span key="w" dir="auto" className="text-ink-2">{item.shown_for.join(", ")}</span>]} /> : item.description ? L("These words are too general. Name the thing, the place or the person.") : L("Without words it is never shown.")}
      </p>
    </div>
  );
}

function Picture({ item, className }: { item: OwnItem; className?: string }) {
  return (
    <span className={cn("relative block overflow-hidden bg-[var(--screen)]", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a private picture served by the engine per account */}
      <img src={fileUrl(`media/${item.media_id}/small`)} alt={item.description} loading="lazy" className="size-full object-cover" />
      {item.kind === "video" ? (
        <span className="absolute bottom-2 start-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 font-mono text-xs text-white">
          <Play aria-hidden className="size-3" /> {clock(item.seconds ?? 0)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Add and describe own photos and clips. `compact` (on the page for a new edit) shows only what was added on this visit
 * and says how many more there are. Shown only when the engine offers it.
 */
export function MyMedia({ own, compact, disabled }: { own: Own; compact?: boolean; disabled?: boolean }) {
  const L = useSay();
  const { list, chosen, choose, sending, problems, fresh, send, say, remove } = own;
  const [agreed, setAgreed] = useState(false);
  if (list === "off") return null;
  if (list === null) return problems.length ? <p role="alert" className="field-error">{L(problems[0])}</p> : <div className="skeleton h-24 rounded-[var(--radius-lg)]" role="status" aria-label={L("Loading your pictures")} />;

  const shown = compact ? list.items.filter((i) => fresh.includes(i.media_id)) : list.items;
  const rest = list.items.length - shown.length;
  return (
    <div data-testid="own-media">
      {chosen.length ? (
        <div className="rounded-[var(--radius-lg)] border border-line-strong p-4">
          <p className="text-sm font-medium">{chosen.length === 1 ? L("Add this file:") : L("Add these {0} files:", chosen.length)} <span className="font-normal text-muted" dir="auto">{chosen.slice(0, 4).map((f) => f.name).join(", ")}{chosen.length > 4 ? L(" and {0} more", chosen.length - 4) : ""}</span></p>
          <label className="mt-3 flex items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" data-testid="own-rights" />
            <span>{L(list.rights_text)}</span>
          </label>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" disabled={!agreed || disabled} onClick={() => void send()}>{chosen.length === 1 ? L("Add it") : L("Add them")}</Button>
            <Button variant="ghost" onClick={() => choose([])}>{L("Cancel")}</Button>
          </div>
        </div>
      ) : sending ? (
        <div className="rounded-[var(--radius-lg)] border border-line p-4" role="status">
          <p className="flex items-center justify-between gap-3 text-sm">
            <span className="truncate" dir="auto">{L(sending.share >= 1 ? "Reading {0}" : "Adding {0}", sending.name)}</span>
            {sending.left > 1 ? <span className="shrink-0 text-muted">{L("{0} left", sending.left)}</span> : null}
          </p>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface"><div className="h-full bg-accent" style={{ width: `${100 * sending.share}%` }} /></div>
        </div>
      ) : (
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!disabled && e.dataTransfer.files.length) choose(Array.from(e.dataTransfer.files));
          }}
          className={cn("flex cursor-pointer items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line-strong px-5 transition-colors focus-within:border-accent hover:bg-surface", compact ? "min-h-14 py-3" : "min-h-28 justify-center py-8")}
        >
          <ImagePlus aria-hidden className="size-5 shrink-0 text-muted" />
          <span className="text-sm"><span className="font-medium">{L("Add photos or clips")}</span> <span className="text-muted">JPEG, PNG, WebP, MP4, MOV</span></span>
          <input
            type="file" multiple accept={ACCEPT} disabled={disabled} className="sr-only" data-testid="own-input"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length) choose(files);
            }}
          />
        </label>
      )}
      {problems.map((p) => <p key={p} role="alert" className="field-error">{L(p)}</p>)}

      {shown.length ? (
        <ul className={cn("mt-4 grid gap-4", compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-4")} data-testid="own-items">
          {shown.map((i) => (
            <li key={i.media_id} className="overflow-hidden rounded-[var(--radius-md)] border border-line" data-id={i.media_id}>
              <a href={fileUrl(`media/${i.media_id}/full`)} target="_blank" rel="noreferrer" aria-label={L("Open {0}", i.description || L("this picture"))}>
                <Picture item={i} className="aspect-[4/3]" />
              </a>
              <Words item={i} onSay={say} />
              <div className="flex items-center justify-between gap-2 border-t border-line px-3 py-1.5">
                <span className="text-xs text-muted">{i.used_in ? (i.used_in === 1 ? L("In 1 edit") : L("In {0} edits", i.used_in)) : L("Not used yet")}</span>
                <ConfirmButton ask={L("Remove for good")} onConfirm={() => void remove(i.media_id)}>{L("Remove")}</ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      ) : compact ? null : (
        <p className="mt-6 max-w-prose text-muted">{L("Nothing here yet. Start with the things you talk about most: your place, your product, your people.")}</p>
      )}
      {compact && rest ? (
        <p className="mt-3 text-sm text-muted">
          {shown.length ? L("And {0} more ready to be shown when you talk about them.", rest) : rest === 1 ? L("1 picture ready to be shown when you talk about it.") : L("{0} pictures ready to be shown when you talk about them.", rest)}{" "}
          <Link href="/genesis/library" className="underline underline-offset-4 hover:text-ink">{L("See all")}</Link>
        </p>
      ) : null}
    </div>
  );
}
