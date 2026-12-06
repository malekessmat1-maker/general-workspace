import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CREDIT_TENTHS,
  DISPLAY_CREDITS_PER_CREDIT,
  creditsLabel,
  displayCredits,
  displayCreditsFromStored,
  formatDisplayCredits,
  tenthsFromDisplay,
} from "../src/lib/claude/credits.ts";
import { costRows, creditPacks, displayPlanCredits, goodToKnow, savingsPercent, topUp } from "../src/content/pricing.ts";
import { FEATURE_MIN_PLAN, PLAN_ORDER, includedWith, planAllows, upgradeMessage, type PlanFeature } from "../src/lib/plan-features.ts";
import { refusalResponse } from "../src/lib/claude/public.ts";
import { answer } from "../src/lib/assistant.ts";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

// ── the display factor ─────────────────────────────────────────────────────

test("display factor: 1 stored credit = 10 stored tenths = 40 display credits", () => {
  assert.equal(DISPLAY_CREDITS_PER_CREDIT, 40);
  assert.equal(displayCredits(10), 40);
  assert.equal(displayCredits(15), 60);
  assert.equal(displayCredits(5), 20);
  assert.equal(displayCredits(0), 0);
  assert.equal(displayCredits(Number.NaN), 0);
  assert.equal(tenthsFromDisplay(40), 10);
  assert.equal(tenthsFromDisplay(60), 15);
  assert.equal(tenthsFromDisplay(20), 5);
  for (const t of [0, 1, 3, 5, 10, 15, 640, 5400]) assert.equal(tenthsFromDisplay(displayCredits(t)), t, `round trip ${t}`);
  assert.equal(displayCreditsFromStored(1.5), 60);
  assert.equal(formatDisplayCredits(640), "2,560");
  assert.equal(creditsLabel(10), "40 credits");
  assert.equal(creditsLabel(-10), "-40 credits");
});

test("stored prices are unchanged; customers see 40 / 60 / 20", () => {
  assert.deepEqual(CREDIT_TENTHS, { export: 10, opusExport: 15, revision: 5, analysis: 5 });
  assert.deepEqual([CREDIT_TENTHS.export, CREDIT_TENTHS.opusExport, CREDIT_TENTHS.revision].map(displayCredits), [40, 60, 20]);
});

// ── the approved card ──────────────────────────────────────────────────────

test("plan card: same prices and stored credits, display credits 40x, approved savings", () => {
  assert.deepEqual(
    creditPacks.map((p) => [p.name, p.priceCents / 100, p.credits, displayPlanCredits(p), p.savePercent]),
    [
      ["Take", 20, 10, 400, 0],
      ["Scene", 40, 24, 960, 16],
      ["Sequence", 100, 64, 2560, 21],
      ["Feature", 300, 200, 8000, 25],
      ["Studio", 800, 540, 21600, 26],
    ],
  );
  for (const p of creditPacks) assert.ok(Math.abs(p.savePercent - savingsPercent(p)) <= 1, p.id);
  assert.deepEqual(creditPacks.filter((p) => p.recommended).map((p) => p.id), ["sequence"]);
  assert.deepEqual(creditPacks.map((p) => p.plus), [null, "Take", "Scene", "Sequence", "Feature"]);
});

test("plan card: what isn't built yet says so", () => {
  const soon = creditPacks.flatMap((p) => p.features.filter((f) => f.soon).map((f) => `${p.id}: ${f.text}`));
  assert.deepEqual(soon, [
    "scene: Brand kit (logo, colours, fonts)",
    "sequence: 1080p + 4K exports",
    "feature: Ultra AI video shots: 1080p", // no "with sound" since the Ultra tier's model makes no audio (ccfc6601)
    "feature: Priority GPU queue",
    "feature: 2 team seats",
    "studio: 5 team seats (+$25 per extra seat)",
    "studio: Unlimited brand kits",
    "studio: Custom style model trained on your brand’s footage",
    "studio: Unused credits roll over 1 month",
    "studio: Dedicated account manager",
  ]);
});

test("plan card: no own-key discount, no yearly plan, no one-time API unlock", () => {
  const text = JSON.stringify({ creditPacks, costRows, goodToKnow });
  assert.doesNotMatch(text, /save 30%|own (ai |api )?key|bring your own/i);
  assert.doesNotMatch(text, /year|annual/i);
  assert.doesNotMatch(text, /\$49|unlock/i);
});

test("what things cost: display credits from the constants the server charges with", () => {
  const rows = Object.fromEntries(costRows.map((r) => [r.label, r.value]));
  assert.equal(rows["Edit + export"], "40 credits (Lite or Medium) · 60 (High)");
  assert.equal(rows["Changes to an edit"], "First 2 free, then 20 credits each");
  assert.equal(rows["Voiceover in your voice"], "20 credits a minute");
  assert.equal(rows["Dub into another language"], "40 credits a minute");
  assert.equal(rows["Lip sync"], "+80 credits a minute");
  assert.equal(rows["Premium AI video shot"], "24 credits a second (5 seconds = 120)");
  assert.equal(rows["Ultra AI video shot, 1080p"], "40 credits a second (8 seconds = 320)"); // label since ccfc6601; price unchanged
  assert.equal(costRows.find((r) => r.label === "Ultra AI video shot, 1080p")?.soon, true, "Ultra shots aren't on sale yet");
  assert.equal(rows["Clone your voice"], "Free");
  assert.equal(rows["Extra credits"], "400 for $25");
  assert.equal(costRows.find((r) => r.label === "Extra credits")?.soon, true, "top-ups aren't on sale yet");
  assert.equal(topUp.available, false);
  assert.match(goodToKnow.join(" "), /refunded in full/);
  assert.match(goodToKnow.join(" "), /reset/);
});

// ── plan gating ────────────────────────────────────────────────────────────

test("gating: which plan first includes each feature", () => {
  assert.deepEqual(FEATURE_MIN_PLAN, {
    voice: "scene", dub: "sequence", ai_shots: "sequence", ai_shots_top: "feature", assistant: "sequence", "4k": "sequence", project_export: "sequence", lipsync: "feature", api: "feature",
  });
  const table = Object.fromEntries(PLAN_ORDER.map((plan) => [plan, (Object.keys(FEATURE_MIN_PLAN) as PlanFeature[]).filter((f) => planAllows(plan, f))]));
  assert.deepEqual(table, {
    take: [],
    scene: ["voice"],
    sequence: ["voice", "dub", "ai_shots", "assistant", "4k", "project_export"],
    feature: ["voice", "dub", "ai_shots", "ai_shots_top", "assistant", "4k", "project_export", "lipsync", "api"],
    studio: ["voice", "dub", "ai_shots", "ai_shots_top", "assistant", "4k", "project_export", "lipsync", "api"],
  });
  for (const f of Object.keys(FEATURE_MIN_PLAN) as PlanFeature[]) {
    assert.equal(planAllows(null, f), false, `no plan: ${f}`);
    assert.equal(planAllows("nonsense", f), false, `unknown plan: ${f}`);
    assert.equal(planAllows(null, f, { unlimited: true }), true, `admins: ${f}`);
  }
});

test("gating: the upgrade message names the plan", () => {
  assert.equal(includedWith("dub"), "Dubbing is included with Sequence and above.");
  assert.equal(includedWith("ai_shots_top"), "Top-quality AI shots are included with Feature and above.");
  assert.equal(includedWith("api"), "The developer API and API keys are included with Feature and above.");
  assert.equal(upgradeMessage("lipsync"), "Lip sync is included with Feature and above. Upgrade your plan at /pricing to use it.");
  assert.match(upgradeMessage("voice"), /^Voice cloning and voiceovers are included with Scene and above\./);
});

// ── customer-facing text ───────────────────────────────────────────────────

const PROVIDER = /claude|anthropic|opus|sonnet|haiku/i;

test("customer-facing text never names the AI provider or its models", () => {
  const texts = [
    JSON.stringify({ creditPacks, costRows, goodToKnow }),
    ...(Object.keys(FEATURE_MIN_PLAN) as PlanFeature[]).map(upgradeMessage),
    refusalResponse({ ok: false, code: "insufficient_credits", reason: "", needed_tenths: 15, balance_tenths: 3 }).message,
    refusalResponse({ ok: false, code: "high_demand", reason: "daily_cap" }).message,
    answer("how much are the plans?").text,
    answer("how do credits work?").text,
    answer("can I cancel?").text,
  ];
  for (const t of texts) assert.doesNotMatch(t, PROVIDER, t);
});

test("refusals and the assistant quote display credits", () => {
  assert.equal(refusalResponse({ ok: false, code: "insufficient_credits", reason: "", needed_tenths: 10, balance_tenths: 640 }).message, "This needs 40 credits and you have 2,560.");
  assert.match(answer("how much are the plans?").text, /Take \$20\/month \(400 credits\).*Sequence \$100\/month \(2,560 credits\)/);
  assert.match(answer("how do credits work?").text, /then 20 credits a change/);
});

/**
 * Customer-facing source: pages and components, minus the exempt legal pages and admin screens, and the AI-app setup
 * guide (it names the third-party apps people connect Era to, such as the Claude apps, as their own menus do).
 */
const EXEMPT = /^src\/app\/(privacy|terms|legal|refunds|admin|api)\b|^src\/components\/account\/(Admin|ConnectAiApps)/;
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|mdx?)$/.test(name) ? [path] : [];
  });
}

test("customer-facing pages and components don't show the provider's or models' names", () => {
  const files = [...sourceFiles("src/app"), ...sourceFiles("src/components"), ...sourceFiles("src/content")].filter((f) => !EXEMPT.test(f));
  assert.ok(files.length > 50);
  for (const f of files) {
    const code = readFileSync(f, "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "") // block and JSX comments
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/^\s*import .*$/gm, "");
    const hit = /\b(Claude|Anthropic|Opus|Sonnet|Haiku)\b/.exec(code);
    assert.equal(hit, null, `${f}: ${hit?.[0]}`);
  }
});
