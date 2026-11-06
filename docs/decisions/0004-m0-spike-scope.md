# 0004: M0 spike shortcuts that M1 and M2 replace

Status: accepted (M0)

M0 exists to prove the threading and rendering direction. To stay near its 1,000-line estimate, it takes shortcuts that later milestones replace:

- **Bench world, not the ECS.** `packages/sim/src/bench-world.ts` moves entities toward random targets with integer and Q16.16 math (octagonal distance, no sqrt). M1 replaces it with the ECS, command queue and `hashState()`. Its FNV hash and golden-value tests are the start of the determinism suite.
- **PRNG.** mulberry32 with a single stream. M1 adds named streams; the algorithm may stay.
- **Territory stub in render.** The overlay pipeline is real: a per-tile `DataTexture` sampled in a TSL node material, with brighter border tiles. The owner grid comes from a stub (discs around start areas) computed in `render`. In M2, `sim` computes territory and sends it through `protocol`.
- **Cosmetic heightfield in render.** Height is cosmetic per the brief, so value noise in `render` is allowed to use float math. Map tiles and rules come from `sim` in M1.
- **Worker tick timing.** `performance.now()` in a Worker is coarsened to about 0.1 ms without cross-origin isolation, so the in-browser tick time is a rough average. `pnpm bench` measures sim tick time precisely in Node.
- **WebGPU in automation.** Playwright's bundled Chromium cannot create a WebGPU device on this Windows machine (missing `dxcompiler.dll`) and is headless in CI, so CI exercises the WebGL2 path and the automatic fallback. `pnpm test:e2e:webgpu` uses installed Chrome with the GPU and asserts the WebGPU backend locally.
