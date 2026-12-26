# 0079: The player's song list, and music that keeps its place

Status: **built, for the owner's review** (2026-12-20, `feature/v0.7.0`, not committed).

Owner's request: the music starts over after Alt+Tab; it should go on from where it was, in a way that holds up as songs are added. Players should be able to turn songs off and change their order in Settings. This is the game's first personalization.

## Keeping the place

The player forgot its tune whenever it stopped. Now it keeps the song, the tune, the seconds played and the seed of the arrangement. Tunes are arranged with some chance, so the seed is what makes the second half fit the first.

- Hidden page, music switched off, volume at 0: it fades out and later goes on from the same second, with a short fade in. Held notes sound on; plucked ones have died away.
- A fight puts the calm tune aside. It goes on afterwards.
- The menu and every match are pages of their own, so the place is also written to `sessionStorage` when a page is left. The next page takes it up at the first click, which browsers require before any sound.

## The list

- A row is a song, not a tune: Hearth Songs is one row with its five tunes. Songs take turns in order; a song with several tunes plays the next one each time round. Before, tunes were drawn by chance.
- Settings hold two lists of ids, `musicOrder` and `musicOff`. A song they do not name joins at the end, turned on, so new songs need no migration.
- A song that is off never plays by itself. If no song that is on has battle tunes, the calm music plays on through a fight; if all are off, there is no music. The list says so in both cases.
- Listen plays a song at once, also one that is off, and a fight does not cut it short.
- Arrow buttons instead of dragging: they work with the keyboard and on touch, and the list is short.
- `?song=<number>` still plays one song only, whatever the list says.

`packages/ui/src/song-list.ts` holds the rules of the list, `apps/web/src/music/songs.ts` the turns, `player.ts` the place.
