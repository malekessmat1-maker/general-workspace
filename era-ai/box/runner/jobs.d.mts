// Types for jobs.mjs (used by the web app's tests; the runner itself is plain JavaScript).
export type JobKind = "render" | "transcribe";
export type Job = { name: string; kind: JobKind; env: Record<string, string>; files: { path: string; content: Buffer }[]; timeoutSeconds: number };
export type RunnerConfig = {
  secret: string; port: number; image: string; jobsDir: string; network: string; subnet: string; bridge: string;
  dns: string[]; hostAliases: string[]; maxJobs: number; maxQueue: number; maxTimeoutSeconds: number; pids: number; shm: number;
  scratch: "tmpfs" | "disk"; scratchSize: number; minFree: number; user: string;
  limits: Record<JobKind, { cpus: number; memory: number }>;
};
export type ContainerSpec = {
  Image: string; Cmd: string[]; User: string; WorkingDir: string; Env: string[]; Labels: Record<string, string>; NetworkDisabled: boolean;
  HostConfig: {
    AutoRemove: boolean; Init: boolean; ReadonlyRootfs: boolean; Tmpfs: Record<string, string>; Binds: string[]; Mounts: { Type: string; Target: string }[]; CapDrop: string[];
    SecurityOpt: string[]; Privileged: boolean; NanoCpus: number; Memory: number; MemorySwap: number; PidsLimit: number; ShmSize: number;
    NetworkMode: string; Dns: string[]; ExtraHosts: string[]; IpcMode: string;
    PidMode: string; LogConfig: { Type: string; Config: Record<string, string> };
  };
};
export const JOB_ENV: Record<JobKind, string[]>;
export const MAX_FILES: number;
export const MAX_FILE_BYTES: number;
export const MAX_INPUT_BYTES: number;
export function bytes(value: unknown, fallback: number): number;
export function loadConfig(env?: Record<string, string | undefined>): RunnerConfig;
export function validateJob(body: unknown, config: RunnerConfig): { job: Job; error?: undefined } | { job?: undefined; error: string };
export function containerSpec(job: Job, config: RunnerConfig, inputDir: string, deadline?: number): ContainerSpec;
export const NOT_DELIVERED: number;
export const INTERRUPTED: string;
export function abnormalEnd(end: { timedOut?: boolean; stopped?: boolean; noSpace?: boolean; exitCode: number | null; oom?: boolean }): string | null;
