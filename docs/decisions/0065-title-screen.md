# 0065: The title screen

Date: 2026-12-05. Status: accepted by the owner (2026-12-05).

## Context

The owner asked for a lighter main menu (2026-12-05). One page held everything: continue, the guided match, the whole new-game setup, the match format, settings and the saved games. The main screen should offer a few choices instead: the tutorial, saved games, or setting up a skirmish. Each should open its own screen. The owner shared the title screen of an old strategy game as a mood: a short menu of words in the middle, framed by classical ornament. Multiplayer should be on the menu but disabled, because it may come much later. The player's own nation should also default to Random nation, like the other sides.

## How the look was chosen (2026-12-05)

- **First look:** an olive wreath around a menu of large serif words, between a green standard of truce and a crimson standard of war. The owner found it too close to that game.
- **Second look:** a panel in the game's own type and colours. The owner liked the tones but found it too plain for a game's title screen, a menu on a flat backdrop. They asked for that screen's grandeur in our colours, fitting our game.
- **The owner approved the third look below.** The wreath and its standards were removed.

## Decision

- **The scene** (`packages/ui/src/title-scene.tsx`): our own SVG in the game's low-poly style, drawn once from a fixed seed so it is the same on every visit. It is a valley at sunset.
  - Faceted, snow-capped mountains in two ranges, shaded toward the sun. The sun sets behind the logo, with slow light rays.
  - A lake catching the light in the valley, with mist, drifting clouds and a flock of birds.
  - On the left hill, a town at peace: lit windows, a pillared hall with a green banner, olive trees and chimney smoke.
  - On the right hill, a fortress at war: walls, towers, a keep, red banners and watch fires.
  - Dark pines frame both sides, and sparks rise from the fires.
  - Its three layers shift a few pixels with the pointer, for depth.
  - The scene stays, dimmed, behind the Skirmish, Saved games and Settings screens.
- **The title screen** (`Home` in `packages/ui/src/MainMenu.tsx`):
  - The logo, glowing in the sunlight, and the tagline.
  - One menu on glass over the scene, with a double gold frame, curled gold corners, and a crest on top: an olive branch crossed with a sword on dark green.
  - Each row has an icon tile with our icons, the choice in the game's sans type and a line on what it does. The main choice (Continue, else Skirmish) is in the gold of the Start match and Advance buttons. Multiplayer is greyed with a "Coming later" tag.
  - The look takes only the mood of that game's screen, not its layout or art.
- **Reduced motion:** under `prefers-reduced-motion` the scene is still and the sparks are hidden.
- **Items:**
  - **Continue** appears only when a match was left (decision 0043). It is the first item, in gold, with the match's nation, time and date.
  - **Skirmish**, **Guided match** and **Saved games** (with a count badge).
  - **Multiplayer** is disabled, tagged "Coming later".
  - **Settings**.
  - When nothing is left to continue, Skirmish is the gold item.
- **Screens of their own:**
  - Skirmish holds the old new-game card and the match card.
  - Saved games holds the saves list in a card whose list scrolls.
  - Settings holds the settings section.
  - Each screen has a Back button and a small logo, and Escape goes back too.
  - A failed load opens the Saved games screen with its reason, as the dialog did before.
- **Random nation for the player.** The picker offers Random nation for the player too, and it is the default. `startGame` in `apps/web/src/main.ts` settles it as `NATIONS[seed % NATIONS.length]`, so the match URL, replays and saves name a real nation, and the hint "Decided by the match seed" stays true. The sim is unchanged.
- **Test ids.** `main-menu-screen`, `menu-continue`, `menu-continue-start`, `menu-tutorial`, `menu-saves-open`, `menu-saves`, `menu-saves-close`, `menu-nation`, `menu-start` and the side, format and difficulty ids are kept. New ones: `menu-home`, `menu-skirmish`, `menu-skirmish-screen`, `menu-multiplayer`, `menu-settings-open`, `menu-settings` and `menu-back`.

## Effect

UI and web-app composition only. There are no rule, snapshot or replay changes.
