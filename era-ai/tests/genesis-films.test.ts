import { test } from "node:test";
import assert from "node:assert/strict";
import { filmOf, together } from "../src/components/genesis/studio/films.ts";

const e = (project_id: string, state = "reviewing") => ({ project_id, state }) as Parameters<typeof together>[0][number];

test("three films asked for in one sentence are found from each of them, in their order", () => {
  const all = [e("proj_b"), e("proj_a-film3", "rendering"), e("proj_a"), e("proj_a-film2")];
  for (const id of ["proj_a", "proj_a-film2", "proj_a-film3"]) assert.deepEqual(together(all, id).map((f) => [f.id, f.n]), [["proj_a", 1], ["proj_a-film2", 2], ["proj_a-film3", 3]]);
  assert.deepEqual(together(all, "proj_b"), []);
  assert.deepEqual(filmOf("proj_a-film12"), { first: "proj_a", n: 12 });
});
