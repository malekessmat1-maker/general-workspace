import assert from "node:assert/strict";
import { test } from "node:test";
import { pointsAt, whichFilm } from "../src/components/genesis/studio/likethis.ts";

test("words that point at a film nobody added", () => {
  for (const said of [
    "Edit my video like this.", "edit my video like this video", "Make it look like this one, please", "make it like this!", "cut it like that reel", "Same style as this",
    "use this style", "Copy this edit", "in the same style as this video", "I want it exactly like this", "Make it like the reference", "use this video as a reference",
    "match the attached video", "Follow this example but make it shorter", "something like this", "do it similar to this", "edit it in this style",
    "اعمل الفيديو بتاعي زي ده", "عايزه زي الفيديو ده", "منتج الفيديو زي ده بس أقصر", "بنفس الستايل ده", "خليه زي كده", "قلّد الفيديو ده", "اعمله زي المثال", "عايز نفس شكل الفيديو ده.",
  ]) assert.equal(pointsAt(said), "film", said);
});

test("words that point at nothing", () => {
  for (const said of [
    "Make it fire", "Make it look like a movie", "make it feel like a documentary", "I like this video, make it shorter", "I love this. Make it punchy", "like a podcast with big captions",
    "Tell it like a story", "cut the part where he says I did this", "Do whatever you think is best", "people like me need this advice at the start", "make it like those viral podcasts with fast cuts",
    "Keep this part and remove the rest", "Use the best line first", "make this video shorter", "edit this video", "cut this", "خليها نار", "اعمل اللي انت شايفه", "خليه زي الأفلام", "عايز الفيديو ده أقصر", "شيل الجزء ده", "",
    "Make it like this: fast cuts, big yellow captions", "اعمله زي كده: كابشن كبير ومن غير مزيكا", "make it fire and show www.mybakery.com at the end", "My page is instagram.com/bakery, mention it", "Add https://example.com/menu to the last picture",
  ]) assert.equal(pointsAt(said), null, said);
});

test("a link is answered as a link", () => {
  for (const said of ["Edit it like https://www.youtube.com/watch?v=abc", "like this: https://vm.tiktok.com/ZM8abc/", "زي ده https://youtu.be/abc", "same as www.example.com/film", "instagram.com/reel/xyz style", "https://example.com/clip", "make it fire like that video https://example.com/clip", "Make it like this: https://vimeo.com/12345"])
    assert.equal(pointsAt(said), "link", said);
});

test("asked in the language it was written in, and only for what can be done here", () => {
  const en = whichFilm("Edit my video like this.", true)!;
  assert.match(en.ask, /^Like which video\? No example is added yet\. Add the video itself/);
  const ar = whichFilm("اعمله زي ده", true)!;
  assert.ok(ar.arabic && /أنهي فيديو/.test(ar.ask) && /[\u0600-\u06ff]/.test(ar.add + ar.without));
  assert.doesNotMatch(whichFilm("like this", false)!.ask, /Add the video/);
  assert.match(whichFilm("like https://youtu.be/abc", true)!.ask, /^Era cannot open links\./);
  assert.equal(whichFilm("Make it fire", true), null);
});
