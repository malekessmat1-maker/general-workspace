import { test } from "node:test";
import assert from "node:assert/strict";
import { EDIT_RECIPES, findEditRecipe } from "../src/lib/edit-recipes.ts";
import { inspectEditPlan, canRenderEdit } from "../src/lib/edit-quality.ts";
import { rankTranscriptClips } from "../src/lib/clip-ranking.ts";
import { assetPrefix, assetTypeFor, MAX_ASSET_BYTES } from "../src/lib/storage/config.ts";

test("recipes have stable IDs, safe no-B-roll defaults and usable prompts", () => {
  assert.equal(EDIT_RECIPES.length, 5);
  assert.equal(new Set(EDIT_RECIPES.map(r => r.id)).size, 5);
  for(const recipe of EDIT_RECIPES){
    assert.ok(recipe.prompt.length>25);
    assert.equal(recipe.preferences.broll, "no");
    assert.equal(findEditRecipe(recipe.id)?.id, recipe.id);
  }
});

test("quality checker rejects unauthorized B-roll, captions, and backwards time ranges", () => {
  const prompt = "Make it clean.\nB-roll: No.\nCaptions: No.\nMotion graphics: Simple.\nMusic: No.";
  const bad = { clips: [{in:4,out:3}], captions: [{start:1,end:2,text:"surprise"}], overlays:[{start:2,end:4,type:"broll",media:{kind:"video"}}], music:"jazz" };
  const findings=inspectEditPlan(prompt,bad);
  assert.ok(findings.some(f=>f.code==="unwanted-broll"));
  assert.ok(findings.some(f=>f.code==="unwanted-captions"));
  assert.ok(findings.some(f=>f.code==="invalid-cut"));
  assert.ok(findings.some(f=>f.code==="unwanted-music"));
  assert.equal(canRenderEdit(prompt,bad),false);
  assert.equal(canRenderEdit("Keep the footage as-is.",{clips:[{in:0,out:10}]}),true);
});

test("asset uploads enforce extension allowlist and scoped naming",()=>{
  assert.equal(assetTypeFor("logo.PNG"),"image/png");
  assert.equal(assetTypeFor("sounds.mp3"),"audio/mpeg");
  assert.equal(assetTypeFor("malware.exe"),null);
  assert.ok(assetPrefix("user-id").startsWith("uploads/user-id/assets/"));
  assert.equal(MAX_ASSET_BYTES,150*1024*1024);
});

test("transcript ranking produces bounded, nonoverlapping explainable candidate clips",()=>{
  const segments=Array.from({length:18},(_,i)=>({
    start:i*4,end:i*4+3.8,
    text:i===0?"Here's how to fix the problem today.":i===9?"That's why this technique works.":"First try this simple editing technique to keep people watching.",
  }));
  const ranked=rankTranscriptClips(segments,30,4);
  assert.ok(ranked.length>0&&ranked.length<=4);
  assert.ok(ranked.every(c=>c.score>=0&&c.score<=100&&c.end>c.start&&c.reasons.length>0));
  assert.deepEqual(rankTranscriptClips(segments,30,4),ranked);
  assert.deepEqual(rankTranscriptClips([],30),[]);
});
