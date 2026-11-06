// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Packages that must stay deterministic and free of browser APIs. */
const DETERMINISTIC = ['packages/sim/**/*.ts', 'packages/ai/**/*.ts'];

const browserAndUiImports = [
  { group: ['three', 'three/*'], message: 'Rendering libraries are not allowed here.' },
  { group: ['react', 'react-dom', 'react-dom/*', 'zustand', 'i18next'], message: 'UI libraries are not allowed here.' },
  { group: ['@truce-or-war/render', '@truce-or-war/ui', '@truce-or-war/web'], message: 'Violates the package dependency direction.' },
];

const bannedMath = ['random', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sinh', 'cosh', 'tanh', 'pow', 'sqrt', 'cbrt', 'hypot', 'exp', 'expm1', 'log', 'log2', 'log10', 'log1p', 'fround'].map(
  (property) => ({
    object: 'Math',
    property,
    message: 'Non-deterministic or float Math is banned in sim and ai. Use the integer/fixed-point helpers.',
  }),
);

const bannedGlobals = [
  'Date', 'performance', 'setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval',
  'requestAnimationFrame', 'queueMicrotask', 'window', 'document', 'self', 'navigator', 'fetch', 'Worker',
  'crypto', 'process',
].map((name) => ({ name, message: `${name} is banned in sim and ai (determinism and portability).` }));

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/out/**', 'playwright-report/**', 'test-results/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}', 'packages/render/**/*.ts', 'packages/ui/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['tools/**/*.ts', 'e2e/**/*.ts', '*.config.{js,ts}'],
    languageOptions: { globals: { ...globals.node } },
  },
  // Localization: no hardcoded UI text; everything goes through t().
  {
    files: ["apps/web/**/*.tsx", "packages/ui/**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "JSXText[value=/\\S/]", message: "Hardcoded UI text: use t() with a key in packages/ui/src/i18n/en.json." },
        { selector: "JSXAttribute[name.name=/^(title|placeholder|alt|aria-label)$/] > Literal", message: "Hardcoded UI text: use t()." },
      ],
    },
  },
  // Determinism and portability: sim and ai.
  {
    files: DETERMINISTIC,
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-properties': ['error', ...bannedMath],
      'no-restricted-globals': ['error', ...bannedGlobals],
      'no-restricted-syntax': [
        'error',
        { selector: "BinaryExpression[operator='**']", message: 'The ** operator is banned in sim and ai.' },
        { selector: "AssignmentExpression[operator='**=']", message: 'The ** operator is banned in sim and ai.' },
      ],
    },
  },
  // Dependency direction (brief section 5).
  {
    files: ['packages/content/**/*.ts', 'packages/protocol/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        ...browserAndUiImports,
        { group: ['@truce-or-war/*', '!@truce-or-war/content', '!@truce-or-war/protocol'], message: 'content and protocol have no game-side dependencies.' },
      ] }],
    },
  },
  {
    files: ['packages/sim/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        ...browserAndUiImports,
        { group: ['@truce-or-war/ai'], message: 'sim may not depend on ai.' },
      ] }],
    },
  },
  {
    files: ['packages/ai/**/*.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: browserAndUiImports }] },
  },
  {
    files: ['packages/render/**/*.ts', 'packages/ui/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [
        { group: ['@truce-or-war/sim', '@truce-or-war/ai', '@truce-or-war/web'], message: 'render and ui read protocol and content only.' },
      ] }],
    },
  },
);
