import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "../src/lib/safe-redirect.ts";

/**
 * Regression for part-A finding 1 (open redirect). The old check in the auth callback route, AuthForm
 * and EarlyAccess was `value.startsWith("/") && !value.startsWith("//")`, which a backslash or an
 * embedded control character bypasses because the WHATWG URL parser treats them specially.
 */

test("safeNext: ordinary same-site paths pass through untouched", () => {
  assert.equal(safeNext("/create"), "/create");
  assert.equal(safeNext("/settings?tab=billing"), "/settings?tab=billing");
  assert.equal(safeNext("/a/b/c#frag"), "/a/b/c#frag");
  assert.equal(safeNext(null), "/create");
  assert.equal(safeNext(""), "/create");
  assert.equal(safeNext(null, "/"), "/");
});

test("safeNext: protocol-relative and backslash bypasses are refused", () => {
  assert.equal(safeNext("//evil.example"), "/create");
  assert.equal(safeNext("//evil.example/phish"), "/create");
  assert.equal(safeNext("/\\evil.example/login"), "/create", "backslash is treated as a path separator by the URL parser");
  assert.equal(safeNext("/\\\\evil.example"), "/create");
  // A literal TAB/CR/LF embedded in the (already-decoded) string collapses the same way: URL parsing
  // strips them, turning "/\t/evil.example" into "//evil.example".
  assert.equal(safeNext("/\t/evil.example"), "/create");
  assert.equal(safeNext("/\r/evil.example"), "/create");
  assert.equal(safeNext("/\n/evil.example"), "/create");
});

test("safeNext: an absolute or scheme-prefixed URL never passes, even disguised", () => {
  assert.equal(safeNext("https://evil.example"), "/create");
  assert.equal(safeNext("http://evil.example/x"), "/create");
  assert.equal(safeNext("javascript:alert(1)"), "/create");
  assert.equal(safeNext("data:text/html,x"), "/create");
  assert.equal(safeNext("evil.example"), "/create", "no leading slash at all");
  assert.equal(safeNext("/@evil.example"), "/@evil.example", "a literal '@' in a path segment is not a userinfo bypass");
});

test("safeNext: a custom fallback is honoured", () => {
  assert.equal(safeNext("//evil.example", "/"), "/");
  assert.equal(safeNext("/\\evil.example", "/pricing"), "/pricing");
});
