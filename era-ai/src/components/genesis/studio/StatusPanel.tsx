"use client";

import type { Status } from "./engine";
import { useSay } from "./Room";

const NAMES: Record<string, string> = {
  director: "Director", transcription: "Transcription", rendering: "Rendering", voice: "Voice", review: "Picture check", assets: "Music and footage", queue: "Queue", storage: "Storage",
};
const FEATURES: Record<string, string> = {
  edit: "Automatic edits", revisions: "Changes in your own words", angles: "A choice of different films", style_test: "Style test",
  reference: "Edit from a reference video", own_media: "Your own photos and clips", names: "Names spelled your way", voice_over: "A ready-made voice that reads your words", own_voice: "Speaking in your own voice", stock_footage: "Stock footage", translation: "Dubbing and translation",
};
const TONE: Record<string, string> = { ready: "bg-success", limited: "bg-warning", busy: "bg-warning", unavailable: "bg-muted" };
const WORD: Record<string, string> = { ready: "Working", limited: "Limited", busy: "Busy", unavailable: "Not available" };

function Dot({ state }: { state: string }) {
  return <span aria-hidden className={`mt-1.5 size-2 shrink-0 rounded-full ${TONE[state] ?? "bg-muted"}`} />;
}

/** What works right now, as the engine itself reports it (it looks; nothing here is assumed). */
export function StatusPanel({ status }: { status: Status | null | "down" }) {
  const L = useSay();
  if (status === null) return <div className="skeleton h-40 rounded-xl" role="status" aria-label={L("Checking the editor")} />;
  if (status === "down")
    return (
      <p role="status" className="frame p-4 text-sm">
        <strong className="font-medium">{L("The editor is not answering.")}</strong> {L("Your edits are safe. This page checks again every few seconds.")}
      </p>
    );
  const missing = status.models.filter((m) => !m.installed);
  return (
    <div className="grid gap-8 md:grid-cols-2" data-testid="status-panel">
      <ul className="flex flex-col gap-3">
        {Object.entries(status.parts).map(([k, p]) => (
          <li key={k} className="flex gap-3 text-sm">
            <Dot state={p.state} />
            <span>
              <span className="font-medium">{L(NAMES[k] ?? k)}</span> <span className="text-muted">{L(WORD[p.state] ?? p.state)}. <bdi>{p.detail}</bdi></span>
            </span>
          </li>
        ))}
        <li className="flex gap-3 text-sm">
          <Dot state={missing.some((m) => m.required) ? "unavailable" : missing.length ? "limited" : "ready"} />
          <span>
            <span className="font-medium">{L("Models")}</span>{" "}
            <span className="text-muted">
              {missing.length ? L("Missing: {0}", missing.map((m) => `${m.name} (${m.for})`).join(", ")) : L("All {0} installed on this machine", status.models.length)}
            </span>
          </span>
        </li>
        <li className="flex gap-3 text-sm">
          <Dot state={status.last_error ? "limited" : "ready"} />
          <span>
            <span className="font-medium">{L("Last problem")}</span>{" "}
            <span className="text-muted">
              {status.last_error ? `${status.last_error.title ?? L("A step did not finish")} (${new Date(status.last_error.at * 1000).toLocaleString()})` : L("None")}
            </span>
          </span>
        </li>
      </ul>
      <ul className="flex flex-col gap-3">
        {Object.entries(status.features).map(([k, f]) => (
          <li key={k} className="flex gap-3 text-sm">
            <Dot state={f.available ? "ready" : "unavailable"} />
            <span>
              <span className="font-medium">{L(FEATURES[k] ?? k)}</span>{" "}
              <span className="text-muted">{f.available ? L("Available") : <>{L("Not available")}. <bdi>{f.why ?? ""}</bdi></>}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
