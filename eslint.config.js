import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "src/integrations/supabase/previewAuthStorage.ts"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", {
        allowConstantExport: true,
        allowExportNames: [
          "mount",
          "homeIntroMarkup",
          "PRERENDER_ROUTES",
          "STATUS_PAGES",
          "mockups",
          "badgeVariants",
          "buttonVariants",
          "useFormField",
          "navigationMenuTriggerStyle",
          "useSidebar",
          "toast",
          "toggleVariants",
          "useAuth",
          "useLang",
        ],
      }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["supabase/functions/**/*.{ts,tsx}"],
    rules: {
      // Edge-function templates are rendered server-side and never participate in Vite HMR.
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: ["src/features/produse/source/**/*.{ts,tsx}"],
    rules: {
      // Fișierele astea sunt livrate ca sursă copiabilă: un singur fișier
      // conține componenta și helperii ei, exact cum îl primește clientul.
      "react-refresh/only-export-components": "off",
    },
  },
);
