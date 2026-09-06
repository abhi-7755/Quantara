import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // The codebase intentionally loads data on mount (async loaders called
      // from useEffect). The new React Compiler rule flags this pattern as an
      // error; disable it until loaders are migrated to a suspense-based flow.
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Legacy create-next-app scaffold copy — not part of the app build.
    "quantara/**",
    // Python analytics service (no JS to lint).
    "analytics-service/**",
  ]),
]);

export default eslintConfig;
