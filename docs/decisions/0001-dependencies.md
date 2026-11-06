# 0001: Dependencies

Status: accepted (M0). Append a row for every new dependency. All licenses below are compatible with AGPL-3.0-only.

| Package | License | Why |
|---|---|---|
| typescript 6.0.x | Apache-2.0 | Language; pinned below 6.1, see 0002 |
| vite, @vitejs/plugin-react | MIT | Dev server and static build (brief stack) |
| three | MIT | Renderer: `WebGPURenderer` with WebGL2 fallback, TSL (brief stack) |
| @types/three | MIT | Types for three |
| react, react-dom, @types/react, @types/react-dom | MIT | DOM UI overlay (brief stack) |
| zustand | MIT | UI state store (brief stack) |
| i18next | MIT | `t()` backend for the English catalog (brief default) |
| vitest | MIT | Unit, rule and determinism tests (brief stack) |
| @playwright/test | Apache-2.0 | Browser smoke tests now, cross-browser hash checks in M1 (brief stack) |
| eslint, @eslint/js, typescript-eslint, globals | MIT | Lint, banned-API and boundary rules |
| tsx | MIT | Runs the TypeScript tools in Node without a build step |
| @types/node | MIT | Types for tools and configs only; not visible to `sim`/`ai` |

Transitive: `esbuild` (MIT) is allowed to run its install script in `pnpm-workspace.yaml` because tsx needs its binary.

Zod is deferred to M1, when the content schemas are written.
