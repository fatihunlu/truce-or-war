# Assets

Every visual and audio asset in the game comes from the packs below. Each pack's license was read in the pack itself (`License.txt`: Creative Commons Zero, CC0) and on its page at kenney.nl. The packs are by Kenney (www.kenney.nl). CC0 needs no attribution; we credit them anyway.

| Pack | Source | License | Used for |
|---|---|---|---|
| Castle Kit | <https://kenney.nl/assets/castle-kit> | CC0 1.0 | City Center, Fort, Tower, flags, rocks, logs, pine trees |
| Fantasy Town Kit 2.0 | <https://kenney.nl/assets/fantasy-town-kit> | CC0 1.0 | Civic and economy buildings, chimneys, stalls, carts, banners, broadleaf trees, rocks |
| Mini Characters | <https://kenney.nl/assets/mini-characters> | CC0 1.0 | Citizens and city guards (cut at their joints and animated), soldiers, rebels, weapons, shields |
| Impact Sounds | <https://kenney.nl/assets/impact-sounds> | CC0 1.0 | Combat and construction sounds |
| Interface Sounds | <https://kenney.nl/assets/interface-sounds> | CC0 1.0 | Interface and event sounds |
| RPG Audio | <https://kenney.nl/assets/rpg-audio> | CC0 1.0 | Blade swings in combat |

**Code-generated parts** (ours, under the project license): the bow and musket sounds, the combat sparks, smoke and arrows, the horses, farm fields, stone bases, coloured unit bases, the city watch's defences, spears, halberds, lanterns and muskets, the spear racks and fire bowls, the terrain and water, and the simple far-distance trees.

**What ships.** `assets/game/models.bin` and `models.json` are built from the kit models by `tools/src/build-assets.ts`, following `tools/src/asset-recipes.ts`. `assets/game/audio/` holds copies of the sounds, renamed by use. The mapping is in `SOUNDS` in `asset-recipes.ts`.

**Rebuilding.** Download the packs, unzip them into `assets/incoming/extracted/<zip name>/` (git ignores `assets/incoming/`), then run `pnpm --filter @truce-or-war/tools build-assets`.

**Logo** (ours, under the project license): `packages/ui/src/brand/logo.svg` is the source. Its lettering is the Cinzel typeface by Natanael Gama (SIL Open Font License 1.1, <https://github.com/google/fonts/tree/main/ofl/cinzel>) at weight 900, turned into outlines; no font file ships. `apps/web/favicon.svg` is a hand-drawn small version of the logo's O, and `apps/web/apple-touch-icon.png` is that O rendered at 180 pixels on a dark tile.

Blocky Characters was reviewed but is not used.
