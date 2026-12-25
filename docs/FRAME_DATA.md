# Frame Data — Feral Kings

> Auto-generated from `src/game/characters/` by `npx tsx scripts/frame-data.ts`.
> Simulation runs at **60 fps**. Startup `i10` = first active frame on frame 10.
> Moves at **−10 or worse on block** are punishable by jabs; **−15 or worse** are launch-punishable.

## RAJA — The Crimson Fang

- **Species**: Bengal Tiger · **Style**: Tiger Claw · Muay Thai
- **Health**: 170 · **Walk F/B**: 0.03 / 0.025 m/f · **Radius**: 0.34 m

| Move | Input | Level | Dmg | Startup | Active | Recov | Total | On Block | On Hit | Reach (m) | Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Claw Jab | `1` | high | 7 | i10 | 2 | 14 | 25 | +1 | +8 | 1.05 | — |
| Twin Claw | `1,1` | high | 8 | i12 | 2 | 16 | 29 | -3 | +6 | 1.12 | FX:claw |
| Ripping Claws | `1,1,2` | mid | 15 | i18 | 3 | 26 | 46 | -9 | KND | 1.20 | Knockdown, FX:claw |
| Fang Cross | `1,2` | high | 11 | i11 | 2 | 19 | 31 | -2 | +6 | 1.18 | — |
| Cross Fang | `2` | high | 11 | i11 | 2 | 18 | 30 | -2 | +6 | 1.18 | — |
| Crimson Hook | `2,1` | high | 15 | i14 | 3 | 22 | 38 | -7 | +5 | 1.08 | CH Knockdown, FX:claw |
| Shin Lash | `3` | mid | 14 | i14 | 3 | 18 | 34 | -6 | +5 | 1.22 | — |
| Twin Lash | `3,4` | high | 18 | i15 | 3 | 24 | 41 | -8 | +6 | 1.25 | CH Knockdown |
| Tiger Roundhouse | `4` | high | 22 | i15 | 3 | 23 | 40 | -8 | +10 | 1.28 | CH Knockdown |
| Gut Claw | `df+1` | mid | 12 | i13 | 2 | 17 | 31 | -1 | +8 | 1.14 | FX:claw |
| Rising Fang | `df+2` | mid | 16 | i15 | 3 | 24 | 41 | -13 | KND | 1.14 | Launch, FX:claw |
| Belly Poke | `d+1` | mid | 6 | i10 | 2 | 15 | 26 | -4 | +5 | 1.02 | High-crush f3–20 |
| Paw Sweep | `d+3` | low | 10 | i16 | 2 | 23 | 40 | -12 | +2 | 1.22 | High-crush f6–30 |
| Tail Sweep | `d+4` | low | 20 | i22 | 4 | 27 | 52 | -22 | KND | 1.30 | Knockdown, High-crush f6–40, FX:spin |
| Pounce | `f+2` | mid | 22 | i19 | 4 | 24 | 46 | -11 | KND | 1.14 | Knockdown, Low-crush f10–22, FX:claw |
| Flying Knee | `f+4` | mid | 25 | i19 | 5 | 25 | 48 | -9 | KND | 0.92 | Knockdown, Low-crush f10–26 |
| Twin Fang Palm | `1+2` | mid | 23 | i17 | 3 | 25 | 44 | -9 | KND | 1.18 | Knockdown |
| Crescent Somersault | `b+4` | mid | 25 | i16 | 5 | 32 | 52 | -18 | KND | 1.18 | Launch, Low-crush f12–36 |
| Tail-Wind Backfist | `b+2` | high | 21 | i19 | 3 | 22 | 43 | +3 | +10 | 1.22 | CH Knockdown, Homing, FX:spin |
| Sky Claw | `jump 1/2` | mid | 14 | i9 | 8 | 14 | 30 | 0 | +9 | 1.05 | Airborne, FX:claw |
| Diving Paw | `jump 3/4` | mid | 17 | i10 | 10 | 12 | 31 | -3 | KND | 1.20 | Knockdown, Airborne |
| Jaws of the Jungle | `1+3` | throw | 35 | i12 | 3 | 26 | 40 | — | KND | 0.92 | Break with 1 or 2 (14f window) |
| ★ Emperor's Tempest | `df+1+2` (Rage) | mid | 59+ | i20 | 4 | 40 | 63 | -18 | Cine | 1.45 | Armor f1–23, Homing, FX:claw |

## MAGNUS — The Iron Silverback

- **Species**: Mountain Gorilla · **Style**: Pit Boxing · Primal Wrestling
- **Health**: 184 · **Walk F/B**: 0.024 / 0.019 m/f · **Radius**: 0.42 m

| Move | Input | Level | Dmg | Startup | Active | Recov | Total | On Block | On Hit | Reach (m) | Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Knuckle Jab | `1` | high | 9 | i12 | 2 | 16 | 29 | +1 | +7 | 1.18 | — |
| Double Knuckle | `1,1` | high | 10 | i14 | 2 | 18 | 33 | -4 | +5 | 1.20 | — |
| Silver Cross | `1,2` | high | 17 | i14 | 3 | 22 | 38 | -6 | +6 | 1.28 | CH Knockdown |
| Iron Hook | `2` | high | 17 | i14 | 3 | 21 | 37 | -5 | +6 | 1.14 | — |
| Twin Hooks | `2,2` | mid | 20 | i18 | 3 | 27 | 47 | -12 | KND | 1.14 | Knockdown |
| Stomp Kick | `3` | mid | 17 | i15 | 3 | 20 | 37 | -7 | +6 | 1.14 | — |
| Mule Kick | `4` | mid | 22 | i18 | 3 | 24 | 44 | -9 | +8 | 1.20 | CH Knockdown |
| Gut Hammer | `df+1` | mid | 14 | i14 | 3 | 19 | 35 | -2 | +7 | 1.18 | — |
| Silverback Uppercut | `df+2` | mid | 21 | i16 | 3 | 25 | 43 | -14 | KND | 1.14 | Launch |
| Ground Knuckle | `d+1` | low | 13 | i18 | 3 | 22 | 42 | -13 | +3 | 1.14 | High-crush f5–34 |
| Leg Crusher | `d+4` | low | 19 | i21 | 4 | 28 | 52 | -16 | KND | 1.22 | Knockdown, High-crush f6–38 |
| Charging Shoulder | `f+2` | mid | 22 | i22 | 6 | 26 | 53 | -13 | KND | 0.95 | Knockdown, Armor f8–23, FX:shoulder |
| Skull Crack | `f+1` | high | 18 | i14 | 3 | 22 | 38 | -6 | +9 | 0.98 | CH Knockdown |
| Hammerfall | `b+2` | mid | 32 | i25 | 3 | 26 | 53 | +2 | KND | 1.20 | Knockdown, Armor f8–24, FX:slam |
| Thunder Clap | `1+2` | mid | 21 | i20 | 3 | 24 | 46 | -6 | +6 | 1.30 | Homing, FX:clap |
| Backhand Swing | `b+1` | high | 22 | i18 | 4 | 22 | 43 | +1 | +8 | 1.30 | CH Knockdown, Homing |
| Double Stomp | `f+4` | mid | 26 | i24 | 5 | 24 | 52 | -8 | KND | 1.05 | Knockdown, Low-crush f12–29, FX:slam |
| Falling Hammer | `jump 1/2` | mid | 19 | i11 | 8 | 14 | 32 | 0 | KND | 1.10 | Knockdown, Airborne |
| Drop Stomp | `jump 3/4` | mid | 18 | i12 | 10 | 12 | 33 | -3 | +8 | 1.12 | Airborne |
| Bone Crusher | `1+3` | throw | 41 | i12 | 3 | 26 | 40 | — | KND | 0.92 | Break with 1 or 2 (14f window) |
| ★ Mountain Breaker | `df+1+2` (Rage) | mid | 60+ | i22 | 6 | 40 | 67 | -18 | Cine | 1.10 | Armor f1–27, FX:shoulder |

## REN — The Dawn Ronin

- **Species**: Human · **Style**: Dawn School Kenjutsu
- **Health**: 166 · **Walk F/B**: 0.028 / 0.026 m/f · **Radius**: 0.31 m

| Move | Input | Level | Dmg | Startup | Active | Recov | Total | On Block | On Hit | Reach (m) | Notes |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Open Palm | `1` | high | 7 | i10 | 2 | 15 | 26 | +1 | +7 | 0.99 | — |
| Tsuka Check | `1,1` | high | 9 | i12 | 2 | 18 | 31 | -3 | +5 | 1.03 | — |
| Returning Light | `1,2 / 1,1,2` | mid | 16 | i17 | 3 | 25 | 44 | -9 | +5 | 1.55 | CH Knockdown, FX:sword |
| First Light | `2` | high | 13 | i15 | 3 | 23 | 40 | -7 | +5 | 1.57 | FX:sword |
| Crossing Rivers | `2,2` | mid | 17 | i18 | 3 | 26 | 46 | -12 | KND | 1.59 | Knockdown, FX:sword |
| Gatekeeper Kick | `3` | mid | 13 | i14 | 3 | 20 | 36 | -5 | +5 | 1.19 | — |
| Temple Bell | `4 / 3,4` | high | 20 | i18 | 3 | 25 | 45 | -8 | +7 | 1.25 | CH Knockdown |
| Reed Palm | `df+1` | mid | 11 | i13 | 2 | 19 | 33 | -2 | +7 | 1.05 | — |
| Rising Dawn | `df+2` | mid | 17 | i17 | 3 | 28 | 47 | -15 | KND | 1.49 | Launch, FX:sword |
| Hidden Hand | `d+1` | mid | 6 | i11 | 2 | 17 | 29 | -5 | +5 | 0.98 | High-crush f3–23 |
| Gravel Step | `d+3` | low | 10 | i16 | 3 | 24 | 42 | -12 | +2 | 1.16 | High-crush f7–30 |
| Fallen Leaves | `d+4` | low | 19 | i25 | 3 | 30 | 57 | -23 | KND | 1.58 | Knockdown, High-crush f9–38, FX:sword |
| Dawnstep | `f+2` | mid | 20 | i22 | 3 | 27 | 51 | -12 | +5 | 1.54 | CH Knockdown, FX:sword |
| Bronze Bell | `f+1` | high | 13 | i14 | 3 | 21 | 37 | -7 | +7 | 1.08 | — |
| Autumn Wheel | `b+2` | high | 19 | i22 | 4 | 28 | 53 | -9 | +6 | 1.62 | CH Knockdown, Homing, FX:sword |
| Iron Reed | `b+1` | mid | 17 | i20 | 3 | 29 | 51 | -12 | +4 | 1.03 | Armor f8–20 |
| Mountain Divide | `1+2` | mid | 26 | i27 | 3 | 29 | 58 | -14 | KND | 1.52 | Knockdown, Armor f10–24, FX:sword |
| Heron Rise | `b+4` | mid | 19 | i18 | 4 | 25 | 46 | -10 | +6 | 1.12 | CH Knockdown, Low-crush f8–22 |
| Crossing the Pass | `f+4` | mid | 22 | i23 | 4 | 28 | 54 | -12 | KND | 1.12 | Knockdown, Low-crush f12–28 |
| Falling Moon | `jump 1/2` | mid | 15 | i12 | 8 | 17 | 36 | -3 | +6 | 1.48 | Airborne, FX:sword |
| Cloud Step | `jump 3/4` | mid | 15 | i11 | 9 | 15 | 34 | -4 | +6 | 1.17 | Airborne |
| Turning Leaf | `1+3` | throw | 34 | i12 | 3 | 26 | 40 | — | KND | 0.92 | Break with 1 or 2 (14f window) |
| ★ A Thousand Mornings | `df+1+2` (Rage) | mid | 57+ | i21 | 4 | 40 | 64 | -18 | Cine | 1.55 | Armor f1–24, FX:sword |
