# 0045: One farmer per Farm, and work places by city

Date: 2026-11-29. Status: proposed, waiting for the owner.

## Context

The resource bar showed "workers/places" over the buildings already built, which did not match what a city can hold. The owner asked for one farmer per Farm, and for the bar to show how many of the places the current cities allow are filled: one city shows 0/6 for Food, a second finished city raises it to 12.

## Decision

- **A Farm takes one worker** at 72 Food per minute (was two at 36), so a Farm yields the same.
- **The bar's places come from the finished cities** for kinds limited per city: Farms by the side's farms per city (research raises it), other kinds by `perCity` (the Academy). Unbuilt places count, City Center foundations do not. Kinds with no per-city limit (Woodcutter Camp, Mine) still count the places built. `JobCount.perCity` says which, and the tooltip explains it.
- The city panel's row per building kind still counts the places built.

## Effect

See decision 0044 for the measured effect of both changes. Each farmer now earns twice as much Food, which frees citizens: by minute 15 sides gather 14% more Food and 21% more Timber.
