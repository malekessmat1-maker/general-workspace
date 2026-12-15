// Builds setup-era-windows.ps1: the template with era-local.mjs embedded, so the one file is all a PC needs.
// Run after changing either file:  node scripts/local/build-windows-setup.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const template = fs.readFileSync(path.join(dir, "setup-era-windows.template.ps1"), "utf8");
const runner = fs.readFileSync(path.join(dir, "era-local.mjs"), "utf8").trimEnd();

if (/[^\x00-\x7F]/.test(runner + template)) throw new Error("Keep both files ASCII: Windows PowerShell 5 reads a .ps1 without a BOM as ANSI.");
if (/^'@/m.test(runner)) throw new Error("era-local.mjs can't have a line starting with '@ (it would end the PowerShell here-string).");
if (!template.includes("__ERA_LOCAL_MJS__")) throw new Error("The template lost its __ERA_LOCAL_MJS__ placeholder.");

const out = template.replace("__ERA_LOCAL_MJS__", () => runner).replace(/\r?\n/g, "\r\n");
fs.writeFileSync(path.join(dir, "setup-era-windows.ps1"), out);
console.log(`Wrote ${path.join(dir, "setup-era-windows.ps1")} (${out.length} bytes)`);
