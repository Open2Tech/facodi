import js from "@eslint/js";
import globals from "globals";
import stylexPlugin from "@stylexjs/eslint-plugin";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "coverage", "test-results", "playwright-report"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "@stylexjs": stylexPlugin,
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      "@stylexjs/valid-styles": ["error", {
        propLimits: {
          borderRadius: { limit: [0], reason: "FACODI surfaces are square; use radii.none." },
          borderTopLeftRadius: { limit: [0], reason: "FACODI surfaces are square; use radii.none." },
          borderTopRightRadius: { limit: [0], reason: "FACODI surfaces are square; use radii.none." },
          borderBottomLeftRadius: { limit: [0], reason: "FACODI surfaces are square; use radii.none." },
          borderBottomRightRadius: { limit: [0], reason: "FACODI surfaces are square; use radii.none." },
          padding: { limit: [0, 4, 8, 12, 16, 24, 32, 48], reason: "Use the FACODI spacing scale." },
          gap: { limit: [0, 4, 8, 12, 16, 24, 32, 48], reason: "Use the FACODI spacing scale." },
        },
      }],
      "@stylexjs/no-unused": "error",
      "@stylexjs/no-conflicting-props": "error",
      "@stylexjs/no-legacy-contextual-styles": "error",
      "@stylexjs/valid-shorthands": "warn",
    },
  },
  {
    files: ["src/components/**/*.{ts,tsx}", "src/pages/**/*.{ts,tsx}"],
    ignores: ["src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: [{
          name: "@tanstack/react-query",
          importNames: ["useQuery", "useQueries", "useInfiniteQuery", "useSuspenseQuery", "useSuspenseQueries", "useSuspenseInfiniteQuery", "useMutation"],
          message: "Keep server-state orchestration in src/features; components and pages consume feature hooks.",
        }],
      }],
    },
  },
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/components/ui/native-select.tsx", "src/**/*.test.tsx"],
    rules: {
      "no-restricted-syntax": ["error", {
        selector: "JSXOpeningElement[name.name='select']",
        message: "Use NativeSelect from @/components/ui/native-select; it owns the 44px target, square geometry and focus ring.",
      }],
    },
  },
  {
    // Disable react-refresh warnings for shadcn/ui components
    // These components follow shadcn/ui patterns with hooks exported alongside components
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  {
    // Disable react-refresh warnings for context providers with hooks
    // Common pattern: AuthProvider component + useAuth hook in same file
    files: ["src/features/**/use*.tsx", "src/features/**/use*.ts"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
);
