"use client";
import { useState } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { ttTrack } from "@/lib/tiktok";

const PLATFORMS = ["YouTube", "TikTok", "Instagram", "Facebook", "LinkedIn", "Other"];

/** Apply for a free video: sent to POWER by email (contact@powerstudios.online); the applicant gets a confirmation email. */
export function FreeVideoForm() {
  const [f, setF] = useState({ name: "", email: "", channel: "", platform: "", idea: "", footageLink: "", website: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const field = "h-12 w-full rounded-2xl border border-line bg-paper px-4 text-[14px] outline-none transition focus:border-ink/40 focus:bg-white";

  if (done) {
    return (
      <div className="rounded-[32px] bg-ink p-8 text-center text-white sm:p-12" role="status">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-crimson">
          <Check className="h-7 w-7" />
        </span>
        <h2 className="display mt-6 text-[34px] sm:text-[44px]">Application sent.</h2>
        <p className="mx-auto mt-3 max-w-md text-[14.5px] text-white/70">
          Thanks, {f.name.split(" ")[0]}. We&apos;ve emailed a confirmation to <span className="font-medium text-white">{f.email}</span>. The POWER team reviews every application personally and
          will email you if your idea is a fit.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const r = await fetch("/api/free-video", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
        const data = await r?.json().catch(() => null);
        setBusy(false);
        if (!r?.ok) return setError(data?.issues?.[0]?.message || data?.error || "We couldn't send your application. Please try again.");
        ttTrack("SubmitForm", { content_name: "Free video application" });
        setDone(true);
      }}
      className="rounded-[32px] bg-white p-6 hairline sm:p-10"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-[13px] font-medium">
          Your name <span className="text-crimson">*</span>
          <input required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" className={`${field} mt-1.5`} />
        </label>
        <label className="text-[13px] font-medium">
          Email <span className="text-crimson">*</span>
          <input required type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" className={`${field} mt-1.5`} />
        </label>
        <label className="text-[13px] font-medium">
          Your channel or page <span className="font-normal text-stone">(link or @handle)</span>
          <input value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} placeholder="youtube.com/@yourchannel" className={`${field} mt-1.5`} />
        </label>
        <label className="text-[13px] font-medium">
          Main platform
          <select value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })} className={`${field} mt-1.5`}>
            <option value="">Choose…</option>
            {PLATFORMS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="text-[13px] font-medium sm:col-span-2">
          What video would you like? <span className="text-crimson">*</span>
          <textarea
            required
            minLength={10}
            rows={5}
            maxLength={4000}
            value={f.idea}
            onChange={(e) => setF({ ...f, idea: e.target.value })}
            placeholder="The type of video, what it's about, how long, and anything you already have (footage, a script…)"
            className="mt-1.5 w-full rounded-2xl border border-line bg-paper p-4 text-[14px] outline-none transition focus:border-ink/40 focus:bg-white"
          />
        </label>
        <label className="text-[13px] font-medium sm:col-span-2">
          Link to your footage <span className="font-normal text-stone">(optional — Google Drive, Dropbox…)</span>
          <input value={f.footageLink} onChange={(e) => setF({ ...f, footageLink: e.target.value })} placeholder="https://drive.google.com/…" className={`${field} mt-1.5`} />
        </label>
        {/* Honeypot: hidden from people, bots fill it. */}
        <input tabIndex={-1} aria-hidden="true" autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} className="hidden" name="website" />
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-crimson/8 px-4 py-3 text-[13px] text-crimson">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-[12.5px] text-stone">
          Your application is emailed to the POWER team at contact@powerstudios.online. Free videos may be shared on POWER&apos;s social media. By applying you agree to our{" "}
          <a href="/terms" target="_blank" className="underline underline-offset-2">
            Terms
          </a>{" "}
          and{" "}
          <a href="/privacy" target="_blank" className="underline underline-offset-2">
            Privacy Policy
          </a>
          .
        </p>
        <button disabled={busy} className="inline-flex h-13 min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-crimson px-7 text-[14.5px] font-medium text-white transition hover:brightness-110 disabled:opacity-50">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Apply for a free video <ArrowRight className="h-4 w-4" /></>}
        </button>
      </div>
    </form>
  );
}
