import type { RenderSpec } from "../../../sandbox/render/src/types";
import type { BoxDriverName } from "./select";

/** One render: the job reports to /api/claude/renders/<id>/{callback,progress} with its one-time token. */
export type RenderBoxJob = {
  kind: "render";
  id: string;
  userId: string;
  attempt: number;
  token: string;
  baseUrl: string;
  spec: RenderSpec;
  hasMedia: boolean;
};

/** One transcription: the job reports to /api/claude/transcribe/<id> with its one-time token. */
export type TranscribeBoxJob = { kind: "transcribe"; id: string; token: string; baseUrl: string };

export type BoxJob = RenderBoxJob | TranscribeBoxJob;
export type BoxKind = BoxJob["kind"];

export type BoxStatus = { name: string; state: "queued" | "running" | "finished" | "unknown"; detail?: string };

/**
 * Where render and transcription jobs run. Every driver starts each job detached and returns its name at
 * once; the job reports back to Era's callback routes, Era stops it when the result is in, and a hard
 * timeout is the backstop.
 */
export interface BoxLauncher {
  readonly name: BoxDriverName;
  /** Starts one job; `sandbox` is the name stored on the job row (used to stop it later). */
  start(job: BoxJob): Promise<{ sandbox: string }>;
  /** Stops a job (best effort; finished or unknown jobs are ignored). */
  stop(name: string | null | undefined): Promise<void>;
  status(name: string): Promise<BoxStatus>;
  /**
   * Readies the job environment ahead of time. Vercel saves a snapshot (its id is returned and stored);
   * Docker has everything baked into the era-box image, so it only checks the image is there.
   */
  prepare(kind: BoxKind): Promise<{ snapshot: string | null; message: string }>;
  /** This month's estimated spend and budget (USD), where the box keeps one (Modal). */
  usage?(): Promise<{ month: string; usd: number; budget_usd: number } | null>;
  /**
   * Starts a container ahead of a job, where the driver can (best effort): transcription (the default) when footage
   * starts uploading, a render while the plan is being written.
   */
  warm?(kind?: BoxKind): Promise<void>;
  /** Why the output upload can't work with this driver here, or null. */
  uploadUnavailable(): string | null;
}
