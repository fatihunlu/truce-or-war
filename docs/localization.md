# Languages

The game is written in English and can be shown in other languages (decision 0082). Code, comments and documents stay in English.

| Language | Catalog |
|---|---|
| English (main) | `packages/ui/src/i18n/en.json` |
| Türkçe | `packages/ui/src/i18n/tr.json` |

## Adding a language

1. Copy `en.json` to `<tag>.json` in the same folder and translate the values. `<tag>` is the BCP 47 tag, such as `de` or `fr`.
2. Add a line to `LANGUAGES` in `packages/ui/src/i18n/languages.ts` with the tag, the language's own name and its `import()`.
3. Run `pnpm test`. The catalog test names every missing, extra or empty text and every wrong `{{value}}`.
4. Play in it. Look at the match panel, the building docks, the tech tree and the menus in a window 1280 pixels wide.

The line in the Settings dropdown, remembering the choice, and the format of numbers, percentages and dates follow by themselves. Languages written from right to left need work on the layout first.

## Changing or adding a text

Put it in **every** catalog. The test fails otherwise.

## Translating well

- Keep every `{{value}}`; its place in the sentence is free.
- Names such as `{{side}}` or `{{age}}` arrive in their basic form. If your language puts endings on names, word the sentence so that none is needed: "Yeni bir çağa girdin: {{age}}."
- Plural texts end in `_one`, `_other` and so on. Give the forms your language has (`Intl.PluralRules`); the test lists them.
- `{{percent}}` mostly comes with its sign. Where English writes `{{percent}}%` or `{{value}}%`, put the sign where your language has it: Turkish `%{{value}}`.
- Labels on buttons, tabs and panels have little room. Keep them about as long as the English ones.
- The game's name stays "Truce or War".
