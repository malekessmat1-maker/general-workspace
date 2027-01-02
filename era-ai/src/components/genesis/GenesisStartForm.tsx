"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { formatBytes } from "@/lib/storage/config";

type Aspect = "9:16" | "16:9" | "1:1";
const ASPECTS = [
  { id: "9:16", label: "9:16", hint: "Tall: Reels, TikTok, Shorts" },
  { id: "16:9", label: "16:9", hint: "Wide: YouTube" },
  { id: "1:1", label: "1:1", hint: "Square" },
] as const;
// Same limits as lib/genesis/start.ts (checked again on the server).
const MAX_FILES = 10;
const MAX_FILE = 200 * 1024 ** 2;
const MAX_TOTAL = 600 * 1024 ** 2;
const MAX_TEXT = 500;

/** Start a Genesis edit: choose videos, say a few words, pick the shape, press Start. Then the edit's own page takes over. */
export function GenesisStartForm() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [instruction, setInstruction] = useState("");
  const [aspect, setAspect] = useState<Aspect>("9:16");
  const [pressed, setPressed] = useState(false); // a shape they chose is kept, the one that stood there may be bettered
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [styles, setStyles] = useState<{ profile_id: string; name: string; enabled?: boolean }[]>([]);
  const [dna, setDna] = useState("");
  useEffect(() => {
    fetch("/api/genesis/dna")
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setStyles((b?.profiles ?? []).filter((p: { enabled?: boolean }) => p.enabled !== false)))
      .catch(() => setStyles([]));
  }, []);

  function problem(list: File[]): string | null {
    if (!list.length) return "Choose at least one video.";
    if (list.length > MAX_FILES) return `Choose ${MAX_FILES} videos at most.`;
    const big = list.find((f) => f.size > MAX_FILE);
    if (big) return `"${big.name}" is too big. Each video can be up to 200 MB.`;
    if (list.reduce((n, f) => n + f.size, 0) > MAX_TOTAL) return "These videos are too big together. Keep them under 600 MB in total.";
    return null;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const p = problem(files);
    if (p) return setMessage(p);
    setBusy(true);
    setMessage("Uploading your videos. Big files can take a minute, keep this page open.");
    const form = new FormData();
    for (const f of files) form.append("files", f);
    form.append("instruction", instruction.trim());
    form.append("aspect", aspect);
    if (pressed) form.append("aspect_chosen", "true");
    if (dna) form.append("dna", dna);
    try {
      const r = await fetch("/api/genesis/projects", { method: "POST", body: form });
      const body = await r.json().catch(() => null);
      if (r.ok && body?.projectId) {
        setMessage("Started. Opening your edit…");
        router.push(`/genesis/${encodeURIComponent(body.projectId)}`);
        return;
      }
      setMessage(body?.error ?? "That did not work. Try again.");
    } catch {
      setMessage("Could not reach Era. Check your connection and try again.");
    }
    setBusy(false);
  }

  const total = files.reduce((n, f) => n + f.size, 0);
  return (
    <form onSubmit={submit} className="mt-6 flex max-w-2xl flex-col gap-8" aria-labelledby="genesis-new-title">
      <div>
        <h1 id="genesis-new-title" className="t-h2">
          Start a new edit
        </h1>
        <p className="mt-2 text-muted">Add your clips, tell us the feel you want, and we make a first version for you to review.</p>
      </div>

      <div>
        <label htmlFor="genesis-files" className="t-label mb-3 block text-muted">
          1. Your videos
        </label>
        <input
          id="genesis-files"
          type="file"
          multiple
          accept="video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm"
          disabled={busy}
          onChange={(e) => {
            const list = Array.from(e.target.files ?? []);
            setFiles(list);
            setMessage(list.length ? problem(list) : null);
          }}
          className="block w-full rounded-xl border border-[var(--line)] p-3 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-surface file:px-4 file:py-2 file:text-ink"
        />
        <p className="mt-2 text-sm text-muted">
          {files.length
            ? `${files.length} ${files.length === 1 ? "video" : "videos"}, ${formatBytes(total)}`
            : "MP4, MOV or WebM. Up to 10 videos, 200 MB each."}
        </p>
      </div>

      <div>
        <label htmlFor="genesis-instruction" className="t-label mb-3 block text-muted">
          2. A few words (optional)
        </label>
        <textarea
          id="genesis-instruction"
          rows={3}
          maxLength={MAX_TEXT}
          value={instruction}
          disabled={busy}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="e.g. Fast and punchy, big captions, keep the funny bit at the end."
          className="block w-full rounded-xl border border-[var(--line)] bg-transparent p-3 text-base"
        />
        <p className="mt-1 text-right font-mono text-xs text-muted">
          {instruction.length}/{MAX_TEXT}
        </p>
      </div>

      <ChoiceGroup legend="3. Shape" options={ASPECTS} value={pressed ? aspect : null} onChange={(a) => { setPressed(true); setAspect(a); }} />

      <div>
        <label htmlFor="genesis-dna" className="t-label mb-3 block text-muted">
          4. Your style (optional)
        </label>
        <select
          id="genesis-dna"
          value={dna}
          disabled={busy}
          onChange={(e) => setDna(e.target.value)}
          className="block w-full rounded-xl border border-[var(--line)] bg-transparent p-3 text-base"
        >
          <option value="">No style profile</option>
          {styles.map((p) => (
            <option key={p.profile_id} value={p.profile_id}>
              {p.name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-sm text-muted">
          <Link href="/genesis/dna" className="underline">
            Take the style test
          </Link>{" "}
          so your edits start the way you like them.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Button type="submit" size="lg" disabled={busy} aria-busy={busy} className="self-start">
          {busy ? "Starting…" : "Start"}
        </Button>
        {message ? (
          <p role="status" className="text-sm text-ink-2">
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
