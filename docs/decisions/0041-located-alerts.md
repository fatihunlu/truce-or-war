# 0041: Events with a place, attack alerts and minimap pings

Date: 2026-11-28. Status: proposed, waiting for the owner.

## Context

The event feed named what happened ("A city is in revolt!") but not where, and nothing told the player when their units or buildings were attacked. With four sides and several cities, a player had to search the map.

## Decision

- **Places come from the digest.** `CityStatus` carries `tileX` and `tileY`, the centre of the City Center. City events (unrest, revolt, calm, police on duty, a city lost, gained or broken away, the capital fallen) point there. War, peace, research and ages have no place.
- **Attack alerts are cosmetic and stay out of `sim`.** The main thread compares hit points between render snapshots (`AttackWatch` in `packages/ui/src/alerts.ts`). An own unit or building that lost hit points is "under attack" only if a unit or building of a hostile side (at war, or the rebels) is striking within 12 tiles. This leaves out attrition and fights between other sides. There is one alert per 16-tile area every 20 seconds, and a hit building is reported before units. The alert plays the alarm sound.
- **Feed:** events with a place are buttons with a pin (red for danger, gold otherwise). A click moves the camera there, and **Backspace** jumps to the newest place, even after its line has faded. The feed moved to the top right, clear of the resource bar, and sits below the stats overlay when that is shown.
- **Minimap:** every event with a place shows an expanding ring there for 4 seconds. Under reduced motion, a still ring shows instead.

## Alternatives considered

- **Attack events from `sim`:** these would be exact, but the simulation would have to carry presentation state in snapshots and hashes, and the rule is that `sim` emits codes for game rules, not alerts. The snapshot already has hit points, the attacking flag and owners.
- **A shortcut other than Backspace:** Space is pause, H is stop and the digits recall groups. Backspace is unused and does not go back in history in current browsers.
