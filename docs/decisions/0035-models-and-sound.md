# 0035: Models and sound

Status: accepted (M6). Sources and licenses are in `ASSETS.md`. The owner downloaded the packs: the pack site does not allow automated downloads.

**Models are baked, not loaded as GLB.** `tools/src/build-assets.ts` reads the kit GLBs, poses the characters, assembles each building and unit from a recipe (`asset-recipes.ts`), and writes one colour per triangle. The game loads two small files. It needs no GLB loader, which keeps the single copy of Three.js, and no textures. A missing model file falls back to the plain shapes.

**Team colour.** Each model has a body and a separate grey part that the renderer tints per side: roofs and banners on buildings, shirts on characters. The camera looks from above, where heads hide shirts, so every unit also stands on a coloured base.

**Cavalry.** The packs have no mounts, so horses are built from boxes in the recipe.

**Sound.** Web Audio on the main thread, started by the first user gesture. Sounds come from the digest, commands and strikes in view, none from the simulation.
