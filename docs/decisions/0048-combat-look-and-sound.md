# 0048: Combat animation, effects and sound

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

Fighters shook their whole body three times a second while striking, with no link to when blows landed, and stood still between blows. The combat sound was a random light metal tick that the owner heard as bleating.

## Decision

- **The snapshot tells the renderer more** (cosmetic, not hashed): `engaged` while a unit or building holds a target in reach, facing it, and the distance to it in quarter tiles. The strike flag still rises on the tick a hit lands.
- **`packages/render/src/combat.ts`** turns that into motion and effects. Melee fighters stand on guard, wind up before the next blow (timed from the unit's attack interval in content), swing through it and recover; sparks fly at the point of contact. Cavalry rear and plunge. Archers draw and loose arrows that arc to the target and stick in the ground; towers, forts and city centres shoot arrows from their tops. Musketeers fire with a muzzle flash, smoke and recoil. A unit that loses hit points flinches; one that disappears right after a hit, or badly hurt, topples, lies for a few seconds and sinks into the ground. A unit that walks into the fog unharmed does not fall.
- **Sound follows the events on screen:** a blade swish at the swing, steel or a shield at contact, a heavy thud for cavalry, a bow twang and whoosh, a musket crack, the thud of an arrow landing, a body falling. Each kind plays once per frame, louder with more of it, quieter when the camera is far, at a slightly random pitch from several variants. Blade sounds come from the RPG Audio pack by Kenney (CC0), impacts from Impact Sounds (CC0); bows and muskets are made in code, since neither pack has them.
