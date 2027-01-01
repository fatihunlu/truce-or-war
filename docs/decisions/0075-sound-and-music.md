# 0075: Battle sounds and music

Status: **built, for the owner's review** (2026-12-13, `feature/heroes-and-trades`, not committed). The owner has to judge it by ear: levels, tuning and timing were measured, but nobody has listened yet.

Owner's request: battle sounds were a jumble; find a solution. Also music in the background that does not get in the way and can be turned off.

## Battle

Before, each kind of sound could start every 55 ms, so a battle started dozens of sounds a second, all in the middle and at full edge.

`BattleMix` (`apps/web/src/battle-mix.ts`, pure and tested) now chooses:
- about six sounds a second in all, three at once at the start, heavy ones first;
- each kind waits between a third of a second and four seconds, with some chance in it;
- the more there is going on, the softer each blow, over one looping murmur made in code;
- left or right by where it happens on screen; softer and duller with the camera's height.

## Mixer

Effects, battle and music each have a level, into one limiter. Music and battle step back while an important sound plays. The alarm sounds at most every 12 seconds and "war" every 4; the event list still shows everything.

Settings: one line each for Sound effects (on or off, level), Battle (its level under the effects) and Music (on or off, level of its own).

## Music

Made in code, like the bow and the musket: no file to download, no license to track, and it can vary.
- Everything is in `apps/web/src/music/`; the list of songs is [docs/music.md](../music.md).
- `songs/`: one file a song, as notes with an arrangement of its own. Tests check the bars, the scale, the chords and, where two melodies meet, that they agree.
- `instruments.ts`: lute, flute, strings, hand drum, harp and viol, each recorded in memory once at start (about 0.15 s of work, in small steps).
- `player.ts`: the hall, the levels and the player.
- Song 2, "Candlelit Court", was added on 2026-12-18 at the owner's request. Balanced by measurement to song 1's loudness and brightness; the owner still has to hear it.
- A tune lasts about two to three minutes, then rests 10 to 26 seconds (3 to 8 after a battle tune). Fighting on screen, or an attack on the player, turns the music to a battle tune. It calms down 25 seconds after the last fighting, once the tune has ended.
- Nothing plays before the first click (browsers require it) or while the tab is hidden.

Measured at the default level: −29 to −32 dB RMS, with peaks between −9 and −13 dB.

- Songs 4, "Fair Winds", and 5, "Banners at Dawn", were added on 2026-12-28 at the owner's request, with two new instruments made in code: a hammered dulcimer and a tabor. One is calm and one is for battle, because battles had only two tunes. Loudness, tuning and clashing notes were measured against the first three songs; the owner still has to hear them.

How the next tune is chosen, and keeping the place: changed by decision [0079](0079-song-list.md).

Not chosen: downloaded tracks. They would add several megabytes and licenses to check, and could not follow the match.
