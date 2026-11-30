import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "dist/**",
    ".vinext/**",
    ".wrangler/**",
    ".sites-runtime/**",
    "outputs/**",
    "public/scanner-runtime/**", // Reproduced, checksum-verified third-party runtime assets.
    "work/**",
    "private/**", // Untracked asset packs and review artifacts, checked by the asset boundary tools.
  ]),
]);

export default eslintConfig;
