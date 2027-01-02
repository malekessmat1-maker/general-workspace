import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "sandbox/render/bundles/**",
    "sandbox/render/node_modules/**",
    // Rushes 7.3 engines, vendored as they are (byte-identical copies are checked by tests).
    "src/lib/engines/rushes/**",
    "sandbox/render/src/engines/**",
    ".open-next/**",
    ".wrangler/**",
    // Desktop app: its own packages and build output.
    "desktop/node_modules/**",
    "desktop/dist/**",
    "desktop/release/**",
    "desktop/.cache/**",
  ]),
  // Electron's main and preload scripts are CommonJS.
  { files: ["desktop/**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
]);

export default eslintConfig;
