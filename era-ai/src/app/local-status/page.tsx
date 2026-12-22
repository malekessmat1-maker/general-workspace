import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AutoRefresh } from "@/components/local-status/AutoRefresh";
import { localStatusEnabled, probeEpoch } from "@/lib/local-status";

export const dynamic = "force-dynamic";
export function generateMetadata(): Metadata {
  if (!localStatusEnabled()) return { title: "Page not found", robots: { index: false, follow: false } };
  return { title: "Local status", robots: { index: false, follow: false } };
}

type Tone = "ok" | "warn" | "bad" | "off";
const TONE: Record<Tone, string> = {
  ok: "bg-emerald-500",
  warn: "bg-amber-500",
  bad: "bg-red-500",
  off: "bg-neutral-400",
};

function Card({ title, tone, state, children }: { title: string; tone: Tone; state: string; children?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-black/10 p-5 dark:border-white/15">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="flex items-center gap-2 text-sm">
          <span className={`inline-block h-2.5 w-2.5 rounded-full ${TONE[tone]}`} aria-hidden />
          {state}
        </span>
      </div>
      {children ? <dl className="mt-4 space-y-1.5 text-sm">{children}</dl> : null}
    </section>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="opacity-60">{k}</dt>
      <dd className="text-right break-all">{v}</dd>
    </div>
  );
}

export default async function LocalStatusPage() {
  if (!localStatusEnabled()) notFound();
  const probe = await probeEpoch();
  const checked = new Date().toLocaleTimeString("en-GB");
  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <AutoRefresh seconds={10} />
      <header className="mb-8">
        <h1 className="t-h1">Local status</h1>
        <p className="t-lead mt-4">
          Epoch, its voice engine and the Colab queue on this computer. Everything here runs locally and free; nothing on
          this page is reachable from the internet. Updates every 10 seconds (last check {checked}).
        </p>
      </header>
      {!probe.ok ? (
        <div className="grid gap-4">
          <Card title="Epoch" tone="bad" state="not answering">
            <Row k="Error" v={probe.error} />
            <Row k="Fix" v="Double-click START.command (GENESIS-LOCAL), then reload." />
          </Card>
        </div>
      ) : (
        <StatusGrid s={probe.status} ms={probe.ms} />
      )}
    </div>
  );
}

function StatusGrid({ s, ms }: { s: import("@/lib/local-status").LocalStatus; ms: number }) {
  const v = s.voice;
  const voiceTone: Tone = !v.configured ? "off" : v.state === "ready" ? "ok" : "bad";
  const q = s.queue;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card title="Epoch" tone="ok" state={`running · ${ms} ms`}>
        <Row k="Mode" v={s.portable ? "Portable (cloud GPUs refused)" : "Standard"} />
        <Row k="Cost" v={s.cost} />
        <Row k="GPU provider" v={s.gpu_provider} />
        <Row k="Jobs running" v={s.active_jobs} />
      </Card>
      <Card title="Cost guard" tone={s.cloud_gpu ? "bad" : "ok"} state={s.cloud_gpu ? "cloud GPU configured" : "$0 · local only"}>
        <Row k="Modal" v={s.gpu_provider.includes("modal") ? "configured (should not be)" : "not used"} />
        <Row k="Paid inference" v="none" />
        <Row k="Public tunnels" v="none" />
      </Card>
      <Card title="Voice engine" tone={voiceTone} state={v.configured ? v.state : "not set up"}>
        {v.device ? <Row k="Runs on" v={v.device.toUpperCase()} /> : null}
        {v.error || v.http ? <Row k="Problem" v={v.error ?? `HTTP ${v.http}`} /> : null}
        {v.note ? <Row k="Set up" v={v.note} /> : null}
        <Row k="Languages" v="23, incl. Egyptian Arabic and mixed Arabic/English" />
        <Row k="Cloning" v="consent and verification required" />
      </Card>
      <Card title="This computer" tone="ok" state={s.hardware.apple_silicon ? "Apple Silicon" : s.hardware.machine}>
        <Row k="System" v={`${s.hardware.system} ${s.hardware.machine}`} />
        <Row k="CPU cores" v={s.hardware.cpu_count ?? "?"} />
        <Row k="Memory" v={s.hardware.ram_gb ? `${s.hardware.ram_gb} GB` : "?"} />
        <Row k="Python" v={s.hardware.python} />
      </Card>
      <Card
        title="Local models"
        tone={s.models.director_ready ? "ok" : "warn"}
        state={s.models.director_ready ? "director ready" : "director missing"}
      >
        <Row k="Director" v={s.models.director.length ? "Qwen2.5 7B (local)" : "not downloaded"} />
        <Row k="Speech recognition" v={s.models.speech_recognition.length ? `${s.models.speech_recognition.length} models` : "none"} />
      </Card>
      <Card
        title="Storage"
        tone={s.storage.state === "missing" ? "bad" : s.storage.low ? "warn" : "ok"}
        state={s.storage.free_gb !== undefined ? `${s.storage.free_gb} GB free` : (s.storage.state ?? "?")}
      >
        <Row k="Folder" v={s.storage.dir} />
        {s.storage.low ? <Row k="Note" v="under 10 GB free: renders may fail" /> : null}
      </Card>
      <Card title="Colab queue" tone={q.configured ? (q.failed ? "warn" : "ok") : "off"} state={q.configured ? "connected" : "off"}>
        {q.configured ? (
          <>
            <Row k="Waiting" v={q.inbox ?? 0} />
            <Row k="On Colab now" v={q.working ?? 0} />
            <Row k="Finished" v={q.outbox ?? 0} />
            <Row k="Failed" v={q.failed ?? 0} />
          </>
        ) : (
          <Row k="Turn on" v="set EPOCH_QUEUE_DIR to your Drive's GenesisQueue folder" />
        )}
      </Card>
    </div>
  );
}
