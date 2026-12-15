import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

// Globals and imports that packages/format and packages/core must never use (CLAUDE.md hard rule 1).
const browserOnlyGlobals = ['chrome', 'browser', 'window', 'document', 'navigator', 'localStorage'];
const browserOnlyImports = ['wxt', 'wxt/*', '#imports', 'webextension-polyfill', '@types/chrome'];

export default tseslint.config(
  { ignores: ['**/node_modules/', '**/.output/', '**/.wxt/', '**/coverage/', 'docs/specs/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{js,ts}'],
    ignores: ['apps/extension/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['packages/format/**', 'packages/core/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...browserOnlyGlobals.map((name) => ({
          name,
          message: 'format/core must not use Chrome or DOM APIs. See CLAUDE.md hard rule 1.',
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: browserOnlyImports,
              message: 'format/core must not depend on extension or browser code.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/extension/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.webextensions } },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
);
