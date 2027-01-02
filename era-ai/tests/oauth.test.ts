import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { checkClientSecret, issueCode, readClient, redeemCode, registerClient, validChallenge, validRedirectUri } from "../src/lib/oauth.ts";

const S = "test-secret";
const verifier = "a".repeat(20) + "B-._~" + "c".repeat(30);
const challenge = createHash("sha256").update(verifier).digest("base64url");

test("redirect URIs: https or local http only", () => {
  assert.ok(validRedirectUri("https://claude.ai/api/mcp/auth_callback"));
  assert.ok(validRedirectUri("http://localhost:6274/oauth/callback"));
  assert.ok(validRedirectUri("http://127.0.0.1:33418/callback"));
  assert.equal(validRedirectUri("http://evil.example/cb"), false);
  assert.equal(validRedirectUri("javascript:alert(1)"), false);
  assert.equal(validRedirectUri("https://x.example/cb#frag"), false);
});

test("dynamic registration round-trips and can't be forged", () => {
  const r = registerClient(S, { client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] });
  assert.ok("client" in r);
  const c = readClient(S, r.client.client_id);
  assert.deepEqual([c?.n, c?.r, c?.a], ["Claude", ["https://claude.ai/api/mcp/auth_callback"], "none"]);
  assert.equal(readClient("other", r.client.client_id), null);
  assert.equal(readClient(S, r.client.client_id.slice(0, -2) + "xx"), null);
  assert.deepEqual(registerClient(S, { redirect_uris: ["http://evil.example/cb"] }), { error: "invalid_redirect_uri" });
  const conf = registerClient(S, { redirect_uris: ["https://a.example/cb"], token_endpoint_auth_method: "client_secret_post" });
  assert.ok("client" in conf && conf.client.client_secret);
  if ("client" in conf) {
    assert.ok(checkClientSecret(S, conf.client.client_id, conf.client.client_secret!));
    assert.equal(checkClientSecret(S, conf.client.client_id, "nope"), false);
  }
});

test("authorisation codes need the right client, redirect, verifier and time", () => {
  const now = 1_800_000_000_000;
  const code = issueCode(S, { userId: "u1", clientId: "era_c_x", redirectUri: "https://a.example/cb", codeChallenge: challenge }, now);
  const ok = redeemCode(S, code, { clientId: "era_c_x", redirectUri: "https://a.example/cb", codeVerifier: verifier }, now + 1000);
  assert.equal(ok?.userId, "u1");
  assert.ok(ok?.nonce);
  assert.equal(redeemCode(S, code, { clientId: "era_c_y", redirectUri: "https://a.example/cb", codeVerifier: verifier }, now), null);
  assert.equal(redeemCode(S, code, { clientId: "era_c_x", redirectUri: "https://b.example/cb", codeVerifier: verifier }, now), null);
  assert.equal(redeemCode(S, code, { clientId: "era_c_x", redirectUri: "https://a.example/cb", codeVerifier: "z".repeat(50) }, now), null);
  assert.equal(redeemCode(S, code, { clientId: "era_c_x", redirectUri: "https://a.example/cb", codeVerifier: verifier }, now + 301_000), null);
  assert.equal(redeemCode("other", code, { clientId: "era_c_x", redirectUri: "https://a.example/cb", codeVerifier: verifier }, now), null);
  assert.ok(validChallenge(challenge));
  assert.equal(validChallenge("short"), false);
});

test("redirect URIs: desktop apps' own schemes are accepted, dangerous ones are not", async () => {
  const { validRedirectUri } = await import("../src/lib/oauth.ts");
  for (const ok of ["https://chatgpt.com/connector_platform_oauth_redirect", "https://claude.ai/api/mcp/auth_callback", "http://127.0.0.1:6274/callback", "cursor://anysphere.cursor-mcp/oauth/callback", "vscode://vscode.github-authentication/did-authenticate", "com.example.app:/oauth"]) {
    assert.equal(validRedirectUri(ok), true, ok);
  }
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "http://evil.com/cb", "file:///x", "https://x.com/cb#frag", "myapp:/cb"]) {
    assert.equal(validRedirectUri(bad), false, bad);
  }
});
