# 0003: Enforce boundaries with built-in ESLint rules

Status: accepted (M0)

The architecture rules (banned APIs in `sim`/`ai`, dependency direction between packages) are enforced with ESLint's built-in `no-restricted-properties`, `no-restricted-globals`, `no-restricted-syntax` and `no-restricted-imports`, configured per path in `eslint.config.js`. No boundary plugin is needed.

A second layer is the compiler: `sim`, `ai`, `content` and `protocol` compile with `lib: ["ES2022"]` and `types: []`, so DOM and Node globals do not type-check there.

`tools/src/lint-boundaries.test.ts` lints probe snippets and asserts that each violation is reported, so a rule that silently stops working fails the tests.

Banned in `sim`/`ai`: `Math.random`, float `Math` (trig, `pow`, `sqrt`, `exp`, `log`, `hypot`, `cbrt`, `fround`), the `**` operator, `Date`, `performance`, timers, `queueMicrotask`, `window`, `document`, `self`, `navigator`, `fetch`, `Worker`, `crypto`, `process`, and imports of three, react, zustand, i18next, render and ui. `sim` also may not import `ai`.
