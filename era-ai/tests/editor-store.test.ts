import { test } from "node:test";
import assert from "node:assert/strict";
import { createEditorStore, HISTORY_LIMIT, shownSpec, subscribeFrame } from "../src/lib/editor/store.ts";
import { editorEnginesOn } from "../src/lib/engines/client-flags.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const spec = (title = "a"): RenderSpec => ({
  version: 1, title, kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 300, duration: 10, hasFootage: true,
  segments: [], captions: [], scenes: [], zooms: [], safe: { top: 0, bottom: 0, left: 0, right: 0 }, language: "en",
});

test("history: commit, undo, redo, a drag preview is one step, a batch is one step", () => {
  const st = createEditorStore(spec("a"));
  const s = () => st.getState();
  s().commit(spec("b"));
  s().preview(spec("dragging"));
  assert.equal(shownSpec(s()).title, "dragging");
  s().commit(spec("c"));
  assert.equal(s().past.length, 2);
  s().batch([(c) => ({ ...c, title: c.title + "1" }), (c) => ({ ...c, title: c.title + "2" })]);
  assert.equal(s().present.title, "c12");
  s().undo();
  assert.equal(s().present.title, "c");
  s().redo();
  assert.equal(s().present.title, "c12");
  s().undo(); s().undo(); s().undo();
  assert.equal(s().present.title, "a");
  assert.equal(s().future.length, 3);
  s().commit((cur) => cur); // no change: no step
  assert.equal(s().future.length, 3);
});

test("history keeps 200 steps", () => {
  const st = createEditorStore(spec("0"));
  for (let i = 1; i <= HISTORY_LIMIT + 50; i++) st.getState().commit(spec(String(i)));
  assert.equal(st.getState().past.length, HISTORY_LIMIT);
});

test("the playhead is transient: 600 frames of playback move no spec, history or selection", () => {
  const st = createEditorStore(spec());
  let drawn = 0;
  const watched = { present: 0, selection: 0, version: 0 };
  const stop = subscribeFrame(st, () => { drawn++; });
  st.subscribe((s, p) => {
    if (s.present !== p.present) watched.present++;
    if (s.selection !== p.selection) watched.selection++;
    if (s.version !== p.version) watched.version++;
  });
  st.getState().setPlaying(true);
  for (let f = 0; f < 600; f++) st.getState().setFrame(f);
  st.getState().setFrame(599); // the same frame again: nothing to draw
  stop();
  assert.equal(drawn, 600); // once on subscribe (frame 0), then frames 1..599
  assert.deepEqual(watched, { present: 0, selection: 0, version: 0 });
});

test("the editor's engine controls show only when NEXT_PUBLIC_ERA_ENGINES names them", () => {
  assert.equal(editorEnginesOn(undefined), false);
  assert.equal(editorEnginesOn("sixbus"), false);
  assert.equal(editorEnginesOn("sixbus, editor"), true);
  assert.equal(editorEnginesOn("all"), true);
});
