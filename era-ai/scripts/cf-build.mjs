// `npm run cf:build` on macOS, Linux and Windows alike: the Cloudflare build with ERA_TARGET=cloudflare set for every
// step (an inline `ERA_TARGET=… cmd` only works in POSIX shells, not in Windows cmd or PowerShell).
import { spawnSync } from "node:child_process";

const env = { ...process.env, ERA_TARGET: "cloudflare" };
for (const cmd of ["opennextjs-cloudflare build", "opennextjs-cloudflare populateCache local", "node scripts/cf-strip-media.mjs"]) {
  const r = spawnSync(cmd, { stdio: "inherit", shell: true, env });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
