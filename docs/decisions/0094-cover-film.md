# 0094: The cover film

**Status:** built 2027-01-01 (owner request of the same day); waits for the owner's review with the rest of v0.8.0.

The README opens with a film instead of a clip of play: each age from first to last with two different nations charging at each other, then art and culture, then the city-states, each with a line of text, then the name.

| Seconds | Scene | Sides | Line |
|---|---|---|---|
| 0 to 3.4 | Ancient Age | Mongolia, Russia | It starts with spears |
| 3.4 to 6.8 | Classical Age | Türkiye, China | Then come the riders |
| 6.8 to 10.3 | Medieval Age | England, France | Steel meets steel |
| 10.3 to 13.8 | Gunpowder Age | Germany, Japan | Then the guns speak |
| 13.8 to 17.2 | Age of Discovery | Türkiye, Russia | Empires collide |
| 17.2 to 22.3 | Himeji Castle, the Tower of London, Hagia Sophia and Peterhof rise | Japan, England, Türkiye, Russia | Or win with art |
| 22.3 to 27.7 | The city-states Venice, Samarkand, Carthage, Malacca and Kano | | Win them over. Or take them. |
| 27.7 to 31.3 | The name over the last battle | | Lead your nation through the ages. Play free in your browser |

- **Revised the same day** after the owner saw it. Soldiers are drawn large beside buildings, so the two are never in one picture: the battles are fought on open land, and no one stands by the Great Works and the city-states. The text gives no number of ages, because more will come. The Great Works open with Japan's, so that Türkiye does not stand in front too often.
- **Files:** `docs/media/cover-film.mp4` (1080p, 60 frames a second, with sound, 21 MB) and `cover-film.webp` (864×486, 20 frames a second, silent, 12 MB, every frame stored whole so the sky stays clean), which plays in the README and links to the game. `gameplay-siege.webp`, the clip it replaces, stays in `docs/media`.
- **What is the game's:** the simulation, renderer, models, dress, flags and effects, drawn frame by frame at 4K and scaled down.
- **What is the film's:** soldiers run about 1.6 times as fast as in play and hit more softly, so that both lines are still standing when they meet; the camera goes lower than a player's can; there is more dust; colour and dark edges are added; health bars, aura rings and, in the battles, all buildings are hidden; the Great Works begin nearly finished, and are finished without their dancing townspeople, with less dust and with lower, more frequent rockets.
- **Sound:** the last sixteen bars and the closing stroke of the game's own "Banners at Dawn" ([music.md](../music.md)). Every battle lasts two bars, each new scene starts on a bar, and the name falls on the last stroke. Under it are the game's battle sounds, and footsteps from Kenney's Impact Sounds, the CC0 pack the game's sounds come from.
- **Made by** the scripts in `tools/out/cover`, which git ignores: they are only on the owner's machine, like those of the battle film (decision 0085).
