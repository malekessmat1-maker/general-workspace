import { test } from "node:test";
import assert from "node:assert/strict";
import { WORKERS_DEV_HOST, workersDevRedirect, type PageRequest } from "../src/lib/workers-dev.ts";

const SITE = "https://eraai.live";
const page = (over: Partial<PageRequest> = {}): PageRequest => ({
  host: WORKERS_DEV_HOST, method: "GET", path: "/pricing", search: "", ...over,
});

test("page loads on era.eraai.workers.dev go to eraai.live, path and query kept", () => {
  assert.equal(workersDevRedirect(page(), SITE), "https://eraai.live/pricing");
  assert.equal(workersDevRedirect(page({ path: "/" }), SITE), "https://eraai.live/");
  assert.equal(workersDevRedirect(page({ path: "/reset-password", search: "?email=a%40b.c&code=12" }), SITE),
    "https://eraai.live/reset-password?email=a%40b.c&code=12");
  assert.equal(workersDevRedirect(page({ method: "HEAD", path: "/oauth/authorize", search: "?client_id=x" }), `${SITE}/`),
    "https://eraai.live/oauth/authorize?client_id=x");
  for (const host of ["ERA.ERAAI.WORKERS.DEV", "Era.eraai.workers.dev", "era.eraai.workers.dev.", "era.eraai.workers.dev:443"]) {
    assert.equal(workersDevRedirect(page({ host }), SITE), "https://eraai.live/pricing", host); // however the Host is written
  }
  for (const path of ["//evil.example/x", "/\\evil.example/x"]) {
    const to = new URL(workersDevRedirect(page({ path }), SITE) as string);
    assert.equal(to.host, "eraai.live", path); // never another host, however the path is written
  }
});

test("other hosts and methods, and the OAuth metadata, stay where they are", () => {
  for (const host of ["eraai.live", "my-branch-era.eraai.workers.dev", "a1b2c3d4-era.eraai.workers.dev", "genesis.eraai.workers.dev", "era.eraai.workers.dev.evil.example"]) {
    assert.equal(workersDevRedirect(page({ host }), SITE), null, host);
  }
  for (const method of ["POST", "PUT", "DELETE", "OPTIONS", "PATCH"]) assert.equal(workersDevRedirect(page({ method }), SITE), null, method);
  for (const path of ["/.well-known/oauth-authorization-server", "/.well-known/oauth-protected-resource/api/mcp", "/.well-known"]) {
    assert.equal(workersDevRedirect(page({ path }), SITE), null, path);
  }
});

test("no usable SITE_URL, or one that is this address: no redirect (and no loop)", () => {
  for (const site of [undefined, "", "not a url", "localhost:3000", "eraai.live:443", "mailto:a@eraai.live", "https://era.eraai.workers.dev",
    "https://ERA.eraai.workers.dev/", "http://era.eraai.workers.dev.:443"]) {
    assert.equal(workersDevRedirect(page(), site), null, String(site));
    assert.equal(workersDevRedirect(page({ host: "era.eraai.workers.dev." }), site), null, `${site} (trailing-dot host)`);
  }
});
