import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import reactPlugin from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import unusedImports from "eslint-plugin-unused-imports";
import globals from "globals";
import tseslint from "typescript-eslint";

export default [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "dist/**",
      "build/**",
      "out/**",
      "out-tauri/**",
      ".tauri-build/**",
      "scripts/**",
      "src-tauri/**",
      "coverage/**",
      "graphify-out/**",
      "public/**",
    ],
  },

  js.configs.recommended,

  ...tseslint.configs.recommended,

  {
    files: ["**/*.{js,mjs,jsx,ts,tsx}"],

    languageOptions: {
      parser: tseslint.parser,

      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: {
          jsx: true,
        },
      },

      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },

    plugins: {
      react: reactPlugin,
      "react-hooks": reactHooks,
      "@next/next": nextPlugin,
      "unused-imports": unusedImports,
    },

    settings: {
      react: {
        version: "detect",
      },
    },

    rules: {
      // React
      "react/react-in-jsx-scope": "off",

      // Hooks
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",

      // Next
      "@next/next/no-html-link-for-pages": "off",

      // Cleanup
      "unused-imports/no-unused-imports": "warn",

      "no-console": [
        "warn",
        {
          allow: ["warn", "error"],
        },
      ],

      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
        },
      ],
    },
  },

  // Node CLI build scripts: console output is their interface.
  {
    files: ["*.mjs"],
    rules: {
      "no-console": "off",
    },
  },

  // Chai assertions (`expect(x).to.be.true`) are property-access expressions.
  {
    files: ["cypress/**/*.{js,ts}"],
    rules: {
      "@typescript-eslint/no-unused-expressions": "off",
    },
  },
];
