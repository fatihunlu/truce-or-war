# The itch.io page

What stands on https://fatihunlu.itch.io/truce-or-war, and what to renew with each release. Texts here are the source: change them here first, then on the page.

Everything to upload for a release goes in one folder, `tools/out/itch/vX.Y.Z/` (not in git):

| In the folder | Where it goes on itch.io |
|---|---|
| `truce-or-war-itch-vX.Y.Z.zip` | **Uploads**, with "This file will be played in the browser" ticked |
| `cover/cover-630x500.png` | **Cover image** |
| `cover/run-background-1280x720.png` | Behind the **Run game** button |
| `screenshots/` | **Screenshots**, in the order of their numbers |
| `gif/` | Inside the **Description** |
| `video/` | YouTube first, then its link in **Gameplay video or trailer** |

## With each release

1. **Build.** `pnpm build` on the released commit. Zip the contents of `apps/web/dist` with `index.html` at the top of the zip, leaving out `determinism.html` and `assets/determinism-*.js`. Try the zip inside an iframe on another origin: menu, language, a match, save, reload, load.
2. **Screenshots.** Five, 16:9, at least 1600 pixels wide, all from the new version: a battle up close, a siege with the panels, a grown city, a sea battle, the tech tree.
3. **GIFs.** Three, each under 3 MB, cut from `docs/media/battle-film.webp`, `gameplay-siege.webp` and `gameplay-sea.webp`. Check that the colours of the sides survive.
4. **Video.** `docs/media/battle-film.mp4`, unless there is a newer film.
5. **Text.** Compare the description below with the README's "What's in the game".
6. **Devlog.** A short post on what is new. Say so if older saves cannot be loaded.

The cover and the background need renewing only when the look of the game changes. They show a full city of a real match from above, with an army staged beside it, graded and with the logo laid over. `tools/out/cover/` holds the scripts: `city.mjs` (still; the army is in `top-ranks.json`), `grade-top.py` (light and colours), `compose.mjs` (logo).

The scripts of v0.7.0 are in `tools/out/itch/scripts/`: `itch-shots.mjs` (city and tech tree) and `itch-gif.py`. Both run from `tools/out/promo/`. The other screenshots are frames of the recorded clips.

## Settings

- **Embed options:** Click to launch in fullscreen. Mobile friendly, scrollbars and SharedArrayBuffer stay off.
- **Genre:** Strategy.

## Description

> `[GIF: 1-battle]`
>
> **A real-time strategy game where peace can win as well as war.**
>
> Build an economy, race through five ages and draw your borders. But armies alone won't carry you: a city that goes hungry, gets conquered or lives under endless war starts to unravel, and the neighbour you betrayed will remember it.
>
> `[GIF: 2-siege]`
>
> **Features**
>
> - Eight nations, each with its own powers, special unit and hero
> - Five ages, from the Ancient Age to the Age of Discovery: your city, your people and your soldiers change with each
> - Cities with a mood: neglect them and rebels rise
> - Temples and faith: clergy heal your army, missionaries spy and win enemy soldiers over
> - Diplomacy that remembers: trade, ally, or break your word and pay for it
> - Siege engines, field guns, harbors and war at sea
> - Expeditions that bring back knowledge, soldiers or raw materials
> - Six lands, drawn anew for every match
> - 1 v 1, 2 v 2 or free for all against the AI, on four difficulty levels
> - Play in English or Turkish
>
> `[GIF: 3-sea]`
>
> **New here?** Pick **Guided match** on the title screen.
>
> **Controls**
>
> - Left click or drag: select
> - Right click: move, attack or send citizens to work
> - WASD or screen edges: move the camera
> - Mouse wheel: zoom
> - P or Space: pause
>
> Matches take up to 35 minutes. Play on a computer with a mouse and keyboard. Your saves stay in your browser.
>
> This is an early demo: single player only, with plenty still to come. Free and open source (AGPL-3.0): https://github.com/fatihunlu/truce-or-war

## Video on YouTube

- **Title:** Truce or War: battle film (free browser RTS)
- **Description:** A French army marches on a Turkish city. Truce or War is a free, open source real-time strategy game that runs in your browser, where peace can win as well as war. Play: https://fatihunlu.itch.io/truce-or-war Source: https://github.com/fatihunlu/truce-or-war
