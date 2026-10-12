import { randomUUID } from "node:crypto";
import { ACTIVE_STATUSES, type CreateResult, type JobPatch, type JobStatus, type JobStore, type NewJob, type ServerJob } from "./types.ts";

/**
 * In-memory JobStore with the same rules as the database functions
 * (dedupe, active limit, atomic charge, idempotent refund). Used by tests and
 * the local mock mode; never in production.
 */
export function createMemoryStore(opts: { balances?: Record<string, number>; now?: () => Date } = {}) {
  const jobs = new Map<string, ServerJob>();
  const events = new Set<string>();
  const balances = new Map(Object.entries(opts.balances ?? {}));
  const ledger: { userId: string; delta: number; reason: "project" | "refund"; ref: string }[] = [];
  const now = () => (opts.now?.() ?? new Date()).toISOString();
  const clone = (j: ServerJob): ServerJob => structuredClone(j);

  const store: JobStore = {
    async create(input: NewJob, { activeLimit }): Promise<CreateResult> {
      for (const j of jobs.values()) {
        if (j.userId === input.userId && j.clientRequestId === input.clientRequestId) return { ok: true, job: clone(j), duplicate: true };
      }
      if (input.parentJobId && !jobs.has(input.parentJobId)) return { ok: false, code: "parent_not_found" };
      const active = [...jobs.values()].filter((j) => j.userId === input.userId && ACTIVE_STATUSES.includes(j.status)).length;
      if (active >= activeLimit) return { ok: false, code: "too_many_active", limit: activeLimit };
      const balance = balances.get(input.userId) ?? 0;
      if (balance < input.credits) return { ok: false, code: "insufficient_credits", balance, required: input.credits };
      balances.set(input.userId, balance - input.credits);
      const version = 1 + [...jobs.values()].filter((j) => j.projectRef === input.projectRef).reduce((m, j) => Math.max(m, j.version), 0);
      const stamp = now();
      const job: ServerJob = {
        id: randomUUID(),
        userId: input.userId,
        projectRef: input.projectRef,
        parentJobId: input.parentJobId,
        version,
        kind: input.kind,
        clientRequestId: input.clientRequestId,
        prompt: input.prompt,
        options: input.options,
        references: input.references,
        credits: input.credits,
        refunded: false,
        status: "waiting",
        stage: null,
        progressDone: null,
        progressTotal: null,
        failure: null,
        attempts: 0,
        nextCheckAt: stamp,
        submittedAt: null,
        completedAt: null,
        resultKey: null,
        resultSize: null,
        createdAt: stamp,
        updatedAt: stamp,
        provider: null,
        providerJobId: null,
      };
      jobs.set(job.id, job);
      ledger.push({ userId: input.userId, delta: -input.credits, reason: "project", ref: `${input.projectRef}#${version}` });
      return { ok: true, job: clone(job), duplicate: false };
    },
    async get(id) {
      const j = jobs.get(id);
      return j ? clone(j) : null;
    },
    async byProviderJobId(provider, providerJobId) {
      for (const j of jobs.values()) if (j.provider === provider && j.providerJobId === providerJobId) return clone(j);
      return null;
    },
    async forProject(ref) {
      return [...jobs.values()].filter((j) => j.projectRef === ref).sort((a, b) => a.version - b.version).map(clone);
    },
    async transition(id, from: readonly JobStatus[], patch: JobPatch) {
      const j = jobs.get(id);
      if (!j || !from.includes(j.status)) return null;
      Object.assign(j, patch, { updatedAt: now() });
      return clone(j);
    },
    async due(statuses, at, limit) {
      return [...jobs.values()]
        .filter((j) => statuses.includes(j.status) && j.nextCheckAt !== null && j.nextCheckAt <= at)
        .slice(0, limit)
        .map(clone);
    },
    async stale(status, before, limit) {
      return [...jobs.values()].filter((j) => j.status === status && j.updatedAt < before).slice(0, limit).map(clone);
    },
    async refund(id) {
      const j = jobs.get(id);
      if (!j || j.refunded) return;
      j.refunded = true;
      if (j.credits > 0) {
        balances.set(j.userId, (balances.get(j.userId) ?? 0) + j.credits);
        ledger.push({ userId: j.userId, delta: j.credits, reason: "refund", ref: `${j.projectRef}#${j.version}` });
      }
    },
    async rememberEvent(eventId) {
      if (events.has(eventId)) return false;
      events.add(eventId);
      return true;
    },
  };
  return { store, balance: (userId: string) => balances.get(userId) ?? 0, ledger, jobs };
}
