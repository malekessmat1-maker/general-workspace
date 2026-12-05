import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WELCOME_FROM, paidWelcome, waitlistWelcome, welcomeSender } from "../src/lib/email/welcome.ts";

test("welcome emails come from contact@eraai.live unless WELCOME_EMAIL_FROM says otherwise", () => {
  assert.equal(DEFAULT_WELCOME_FROM, "Era AI <contact@eraai.live>");
  assert.deepEqual(welcomeSender({}), { from: "Era AI <contact@eraai.live>", replyTo: "contact@eraai.live" });
  assert.deepEqual(welcomeSender({ WELCOME_EMAIL_FROM: "Era <hi@x.test>", WELCOME_EMAIL_REPLY_TO: "hi@x.test" }), { from: "Era <hi@x.test>", replyTo: "hi@x.test" });
  assert.deepEqual(welcomeSender({ WELCOME_EMAIL_FROM: "  " }).from, "Era AI <contact@eraai.live>");
});

test("waitlist welcome: a subject, a plain-text body and an HTML body that say they're on the list", () => {
  const w = waitlistWelcome();
  assert.equal(w.subject, "Welcome to the Era AI waitlist");
  assert.match(w.text, /on the list for early access/);
  assert.match(w.html, /^<!DOCTYPE html>/);
  assert.match(w.html, /You&#39;re on the Era AI waitlist/);
  assert.match(w.html, /contact@eraai\.live/);
});

test("paid welcome: names the plan, links to the app, and escapes what it puts into HTML", () => {
  const w = paidWelcome({ planName: "Scene", appUrl: "https://era.test/?a=1&b=2" });
  assert.match(w.subject, /Scene plan is active/);
  assert.match(w.text, /Start editing: https:\/\/era\.test\/\?a=1&b=2/);
  assert.ok(w.html.includes('href="https://era.test/?a=1&amp;b=2"'));
  const tricky = paidWelcome({ planName: "<b>x</b>", appUrl: "https://era.test/" });
  assert.ok(!tricky.html.includes("<b>x</b>"));
});
