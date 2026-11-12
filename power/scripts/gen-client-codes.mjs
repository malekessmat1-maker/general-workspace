// Generates a new client code sheet.
//   ADMIN_ACCESS_CODE='…' node scripts/gen-client-codes.mjs <count> <plaintext-out.json>
// Writes db/seed/client-codes.json (committed): per code a lookup, a salted scrypt hash of its secret part (used to sign
// in) and the code encrypted with AES-256-GCM under a key derived from the admin access code (used to reveal it in
// Admin → Client codes). The plaintext sheet goes to <plaintext-out.json>: keep it OUT of the repository.
// Changing the admin access code later means re-running this (the old sheet can't be revealed with the new code).
import { randomBytes, randomInt, scryptSync, createCipheriv } from "node:crypto";
import { writeFileSync } from "node:fs";

const [count = "100", out] = process.argv.slice(2);
const admin = process.env.ADMIN_ACCESS_CODE?.trim();
if (!admin || !out) {
  console.error("Usage: ADMIN_ACCESS_CODE=… node scripts/gen-client-codes.mjs <count> <plaintext-out.json>");
  process.exit(1);
}
const A = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const rnd = (n) => Array.from({ length: n }, () => A[randomInt(A.length)]).join("");
const KDF = { N: 16384, r: 8, p: 1 };
const kdfSalt = randomBytes(16);
const key = scryptSync(admin.toLowerCase(), kdfSalt, 32, KDF);
const seal = (text) => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, ct, c.getAuthTag()]).toString("base64");
};

const seen = new Set();
const codes = [];
const sheet = [];
while (codes.length < Number(count)) {
  const lookup = rnd(4);
  if (seen.has(lookup)) continue;
  seen.add(lookup);
  const secret = rnd(8);
  const code = `PWR-${lookup}-${secret.slice(0, 4)}-${secret.slice(4)}`;
  const salt = randomBytes(16);
  const hash = scryptSync(secret, salt, 64, KDF);
  const label = `P${String(codes.length + 1).padStart(3, "0")}`;
  codes.push({ label, lookup, secretHash: `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`, cipher: seal(code) });
  sheet.push({ label, code });
}
writeFileSync(
  new URL("../db/seed/client-codes.json", import.meta.url),
  JSON.stringify({ kdf: { salt: kdfSalt.toString("base64"), ...KDF }, verifier: seal("power-admin"), codes }, null, 1) + "\n",
);
writeFileSync(out, JSON.stringify(sheet, null, 1) + "\n");
console.log(`wrote ${codes.length} codes; plaintext sheet: ${out}`);
