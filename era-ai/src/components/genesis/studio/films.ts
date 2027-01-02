import type { Summary } from "./engine";

/** Several films asked for in one sentence are edits of their own, named after the first: proj_x, proj_x-film2, proj_x-film3. */
export function filmOf(id: string): { first: string; n: number } {
  const m = /^(.+)-film(\d+)$/.exec(id);
  return m ? { first: m[1], n: Number(m[2]) } : { first: id, n: 1 };
}

/** The films that were made with this one, itself among them, in their order. Empty for an edit that is alone. */
export function together(edits: Pick<Summary, "project_id" | "state">[], id: string): { id: string; n: number; state: Summary["state"] }[] {
  const { first } = filmOf(id);
  const all = edits.filter((e) => filmOf(e.project_id).first === first).map((e) => ({ id: e.project_id, n: filmOf(e.project_id).n, state: e.state })).sort((a, b) => a.n - b.n);
  return all.length > 1 ? all : [];
}
