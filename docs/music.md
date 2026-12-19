# Music list

Every song in the game, in order. The songs live in [`apps/web/src/music/songs/`](../apps/web/src/music/songs/), one numbered file each. They are our own, written as notes and played by instruments made in code, so there is nothing to download and no license to track (decision [0075](decisions/0075-sound-and-music.md)).

| No. | Song | Sound | Status |
|---|---|---|---|
| 1 | **Hearth Songs** | Lute, soft flute, held strings; a hand drum in battle | In the game, approved by the owner |
| 2 | **Candlelit Court** | Harp, viol, flute, held strings, some lute | In the game, waiting for the owner's ear |

To hear one song only, open the game with `?song=1` or `?song=2` and click once (browsers allow no sound before a click).

## 1. Hearth Songs

File: [`01-hearth-songs.ts`](../apps/web/src/music/songs/01-hearth-songs.ts)

Five short tunes that share one arrangement, so they sound like parts of one song.

| Tune | Plays when | Time signature | Length |
|---|---|---|---|
| Field Morning | calm | 3/4 | 2:04 |
| River Road | calm | 4/4 | 2:52 |
| Lantern Evening | calm | 3/4 | 2:21 |
| Iron Sky | battle | 4/4 | about 2:35 |
| Long March | battle | 4/4 | about 2:30 |

## 2. Candlelit Court

File: [`02-candlelit-court.ts`](../apps/web/src/music/songs/02-candlelit-court.ts)

A slow court dance in D minor, in 6/8, 2:26 long. It plays when things are calm.

1. The harp opens alone.
2. The first melody, on the viol and then the flute, or the other way round.
3. A brighter part in F major.
4. A quiet middle part, with the lute in front.
5. The first melody again, with a second one above it on the flute.
6. The brighter part with both voices, the fullest moment.
7. The first melody once more, slowing down, and a last spread chord on the harp.

## How the game chooses

- A tune plays, then there is a pause, then another tune. The same one never plays twice in a row while there is another to choose.
- When there is fighting, a battle tune takes over. Only song 1 has battle tunes so far.
- No tune is played quite the same way twice.

## Adding a song

1. Write it in `apps/web/src/music/songs/` with the next number.
2. Add it to the end of `SONGS` in [`songs.ts`](../apps/web/src/music/songs.ts).
3. Give it a row and a section here.
