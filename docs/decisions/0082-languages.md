# 0082: Languages

Status: **built, for the owner's review** (2026-12-20, `feature/v0.7.0`, not committed).

Owner's request: a game language in Settings; English is the main language, Turkish comes with it, and more will follow.

- **One table.** `LANGUAGES` in `packages/ui/src/i18n/languages.ts` lists each language with its tag, its own name and how to fetch its catalog. A new language is a catalog and one line there; [localization.md](../localization.md) is the guide.
- **Setting.** `language`, English at first, remembered with the other settings. It stands first in Settings, in the main menu and in a match, and each language is written in its own name so that it can be found from any other. It is a dropdown (owner's choice), so it does not grow with more languages; it shares `Dropdown.tsx` with the nation picker.
- **At once.** The choice shows without a reload: one component at the root draws everything again, and nothing is mounted anew, so the open page stays open. Lines already in the event feed keep the language they were written in.
- **Only what is used.** English is always in the bundle; other catalogs are fetched when chosen (Turkish is 46 kB before compression). At the start the page waits for the catalog before it draws. If it does not arrive, the game is in English for that visit and the choice is kept; in Settings a line says so.
- **Formats follow the game's language.** Percentages and dates used to follow the browser, so an English game in a Turkish browser mixed "%25" into English text. Dates take the player's own region when it speaks the game's language (British dates for an `en-GB` browser).
- **`<html lang>`** follows too: upper case in CSS needs it for the Turkish İ, and so do screen readers.
- **Tests** hold every catalog to the English one: the same keys, the plural forms of that language, the same values in each text, none empty.

The language is not chosen from the browser's, since the owner named English the main language. It would be a small change in `main.ts`.

The Turkish says "sen", avoids endings on inserted names, and translates names of songs and lands. The game's own name stays "Truce or War".
