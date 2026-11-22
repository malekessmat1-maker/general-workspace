/**
 * Where a launch film's picture moves, in seconds on its timeline: the entrance into each scene and the beats inside
 * it (a card landing, a word slamming, a key typed, a logo blooming), mirroring the templates' timings in
 * src/LaunchScenes.tsx and src/LaunchStyles.tsx. The score's sound design (launch-audio.mjs) and Era's real recorded
 * effects (src/lib/render/spec.ts) both hang their sounds on these moments.
 *
 * Kinds: whoosh (peaks at `at`), impact, hit, pop, click, shimmer, glitch, riser (ends at `at`).
 */

/** Where the picture moves inside a scene (seconds from its start), mirroring the templates' timings at 30 fps. */
export function sceneMoves(s, fps) {
  const n = s.items?.length ?? 0;
  const len = (s.end - s.start) * fps;
  const at = (f) => f / fps;
  const out = [];
  const cascade = (first, every) => {
    for (let i = 0; i < n; i++) out.push(["pop", at(first + i * every)]);
  };
  switch (s.kind) {
    case "word_stack": {
      const words = Math.max(1, Math.min(6, n || (s.title ?? "").split(/\s+/).length));
      const per = Math.max(4, Math.floor((len - 6) / words));
      for (let i = 0; i < words; i++) out.push(["hit", at(i * per)]);
      break;
    }
    case "strobe_words":
    case "count_hits":
    case "token_swap": {
      const per = Math.max(s.kind === "token_swap" ? 4 : 3, Math.floor((s.kind === "token_swap" ? len * 0.85 : len) / Math.max(1, n)));
      for (let i = 0; i < Math.max(1, n); i++) out.push([s.kind === "count_hits" ? "impact" : "hit", at(i * per)]);
      break;
    }
    case "countdown": {
      const per = Math.max(5, Math.floor((len * 0.7) / 3));
      for (let i = 0; i < 4; i++) out.push([i < 3 ? "hit" : "impact", at(i * per)]);
      break;
    }
    case "feature_grid":
    case "stat_counter":
      cascade(6, s.kind === "stat_counter" ? 5 : 3);
      break;
    case "bento_grid":
      cascade(4, 2.5);
      break;
    case "checklist":
    case "problem_cross":
    case "timeline_steps":
    case "chat_bubbles": {
      const per = Math.max(4, Math.floor((len * 0.7) / Math.max(1, n)));
      cascade(s.kind === "timeline_steps" || s.kind === "chat_bubbles" ? 4 : 6, per);
      break;
    }
    case "type_on":
    case "terminal":
    case "prompt_generate": {
      const chars = s.kind === "terminal" ? (s.items ?? []).join("").length : (s.title ?? "").length;
      const rate = s.kind === "type_on" ? Math.max(0.6, Math.min(2.2, (len * 0.55) / Math.max(1, chars))) : s.kind === "terminal" ? 0.7 : 0.8;
      for (let c = 0; c < Math.min(chars, 90); c += 2) out.push(["click", at(4 + c * rate)]);
      if (s.kind === "prompt_generate") {
        out.push(["pop", at(4 + chars * 0.8 + 2)]);
        cascade(4 + chars * 0.8 + 4 + 18, 4);
      }
      break;
    }
    case "logo_build":
    case "logo_lockup":
      out.push(["riser_end", 0], ["impact", at(s.kind === "logo_lockup" ? 6 : 8)], ["shimmer", at(s.kind === "logo_lockup" ? 8 : 10)]);
      break;
    case "glass_slab":
    case "logo_end":
    case "url_endcard":
    case "keynote_stage":
      out.push(["shimmer", at(4)]);
      break;
    case "word_slam":
      out.push(["impact", 0], ["glitch", 0]);
      for (let i = 0; i < 4; i++) out.push(["pop", at(6 + i * 2)]);
      break;
    case "glitch_title":
      out.push(["glitch", 0], ["hit", 0]);
      break;
    case "big_number":
    case "kinetic_title":
    case "badge_burst":
    case "spotlight":
      out.push(["hit", 0]);
      break;
    case "cta":
      out.push(["pop", at(12)], ["click", at(38)]);
      break;
    case "before_after":
    case "layers_explode":
    case "editor_timeline":
      out.push(["whoosh_mid", at(8)]);
      break;
    default:
      break;
  }
  return out;
}


/** Every move in the film, in time order: `{ at, kind, pan? }`. Quiet scenes (a blackout, "one more thing") get none. */
export function launchMoves(spec) {
  const fps = spec.fps || 30;
  const out = [];
  for (const s of spec.launch?.scenes ?? []) {
    if (s.kind === "blackout" || s.kind === "one_more_thing") continue;
    const enter = s.enter ?? "cut";
    // Every scene change makes a sound: a whoosh into the moving entrances (and the soft dips), a hit on a hard cut.
    if (["whip", "slide_up", "wipe", "zoom", "dip"].includes(enter) && s.start > 0) out.push({ at: s.start, kind: "whoosh", pan: enter === "whip" ? 0.3 : 0 });
    else if (enter === "cut" && s.start > 0) out.push({ at: s.start, kind: "hit" });
    if (enter === "flash" || enter === "glitch") out.push({ at: s.start, kind: "impact" });
    if (enter === "glitch") out.push({ at: s.start, kind: "glitch" });
    for (const [kind, off] of sceneMoves(s, fps)) {
      const k = kind === "riser_end" ? "riser" : kind === "whoosh_mid" ? "whoosh" : kind;
      out.push({ at: s.start + off, kind: k });
    }
  }
  return out.filter((m) => m.at >= 0 && m.at < (spec.duration ?? Infinity)).sort((a, b) => a.at - b.at);
}
