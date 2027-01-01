# Music list

Every song in the game, in order. The songs live in [`apps/web/src/music/songs/`](../apps/web/src/music/songs/), one numbered file each. They are our own, written as notes and played by instruments made in code, so there is nothing to download and no license to track (decision [0075](decisions/0075-sound-and-music.md)).

| No. | Song | Sound | Status |
|---|---|---|---|
| 1 | **Hearth Songs** | Lute, soft flute, held strings; a hand drum in battle | In the game, approved by the owner |
| 2 | **Candlelit Court** | Harp, viol, flute, held strings, some lute | In the game, waiting for the owner's ear |
| 3 | **Autumn Orchard** | Lute throughout, with viol, flute, harp and held strings | In the game, waiting for the owner's ear |
| 4 | **Fair Winds** | Dulcimer throughout, with flute, viol, harp and held strings | In the game, waiting for the owner's ear |
| 5 | **Banners at Dawn** | Big drum and tabor, lute, viol, flute, held strings; for battle | In the game, waiting for the owner's ear |

To hear one song only, open the game with `?song=` and its number, such as `?song=4`, and click once (browsers allow no sound before a click).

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

## 3. Autumn Orchard

File: [`03-autumn-orchard.ts`](../apps/web/src/music/songs/03-autumn-orchard.ts)

A walking song in E minor, in 4/4, 2:51 long. It plays when things are calm. The lute walks from beginning to end and the others join it: it has the lute of song 1, the harp and viol of song 2, and the same slightly raised notes as both.

1. The lute alone.
2. The first melody, on the viol and then the flute, or the other way round.
3. A wider part, with the harp rising under it.
4. A quiet middle part, with the lute in front.
5. The first melody on the viol, with a second one above it on the flute.
6. The wider part with both, the fullest moment.
7. The lute walks off alone and ends on a spread chord.

## 4. Fair Winds

File: [`04-fair-winds.ts`](../apps/web/src/music/songs/04-fair-winds.ts)

A song for the open sea in D major, in 4/4, 2:39 long, made to go with the Age of Discovery. It plays when things are calm. The hammered dulcimer, new with this song, rocks in groups of three, three and two; the harp rises and falls like a swell.

1. The dulcimer alone.
2. The first melody, on the flute and then the viol, or the other way round.
3. A wider part over the harp.
4. A quiet middle part, with the lute in front.
5. The first melody on the viol, with a second one above it on the flute.
6. The wider part with both, the fullest moment.
7. The lute takes the end of the melody as the ship sails out of sight.

## 5. Banners at Dawn

File: [`05-banners-at-dawn.ts`](../apps/web/src/music/songs/05-banners-at-dawn.ts)

A battle song in G minor, in a rolling 6/8, 2:00 long. It plays when there is fighting. The big drum and the tabor, a small field drum new with this song, carry it, and the lute drives under the melody.

1. Drums and lute.
2. The first melody, on the viol and then the flute, or the other way round.
3. The answer, brighter.
4. The first melody with a second one above it.
5. A low middle part, with the big drum alone.
6. The lute takes the melody; then the answer and the first melody with both voices, and a last stroke.

## How the game chooses

- Songs take turns in the player's order, from top to bottom and over again. A song with several tunes plays its next one each time round. There is a pause after every tune.
- Players change the order and turn songs off in Settings, under Music (decision [0079](decisions/0079-song-list.md)). A song that is off never plays by itself.
- When there is fighting, a battle tune takes over, and afterwards the calm tune goes on from where it was. Songs 1 and 5 have battle tunes, three in all, and take turns: with both turned off, the calm music plays on.
- The music keeps its place when the game is hidden (Alt+Tab), when music is turned off and on, and between the menu and a match.
- No tune is played quite the same way twice.

## Adding a song

1. Write it in `apps/web/src/music/songs/` with the next number.
2. Add it to the end of `SONGS` in [`songs.ts`](../apps/web/src/music/songs.ts).
3. Give it a name and a short description in `en.json`, under `song.<id>`. Players find it at the end of their list, turned on.
4. Give it a row and a section here.
