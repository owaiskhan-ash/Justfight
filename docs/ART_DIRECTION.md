# Art Direction

## Mood
"Mythic martial arts at midnight." Stylised-realistic: believable animal anatomy, heroic
proportions, painterly colour. **Orange/teal contrast**: warm fire and moon vs cool night shadows.

## Palette
| Use | Hex |
| --- | --- |
| Night sky zenith | `#04101c` |
| Night horizon (teal) | `#123a48` |
| Blood moon | `#ff6a2a` |
| Torch fire | `#ffb14a` → `#ff4a12` |
| Moonlight key | `#a9c8ff` |
| Stone | `#4a4f55` / moss `#2f4a35` |
| UI gold | `#f5c46b` |
| Danger red | `#e0312f` |
| P1 accent | `#ff8a2a` (orange) |
| P2 accent | `#4fb8ff` (ice blue) |

## Lighting rig (per scene)
1. Cool moon **key** (casts shadows).
2. Warm **rim** from the braziers behind the fighters.
3. Soft teal hemisphere fill. Never flat: each fighter must read against the background.

## Character rendering pipeline (must be followed by every new fighter)
SDF body → surface nets → auto skinning → procedural paint shader → shell fur →
rigid accessories (eyes, teeth, claws, metal, cloth ribbons).

Rules:
- Silhouette first: a new fighter must be recognisable as a black shape.
- 1 dominant colour, 1 accent, 1 metal. Clothing colour must not match fur.
- Eyes glow (emissive > 1 so bloom picks them up).
- Faces need: brow ridge, eye sockets, nose, mouth line, teeth, animated jaw.

## VFX language
| Event | Effect |
| --- | --- |
| Hit | Orange-white spark burst + streaks + flash |
| Block | Ice-blue ring + few sparks |
| Heavy/launch | + shockwave ring + dust |
| Claw / fist swing | Additive motion ribbon in fighter accent colour |
| Rage | Red rising embers + rim glow |

## Audio direction
Taiko percussion, low drone, sparse pentatonic plucks. Tiger: growl → roar with tremolo.
Gorilla: deep hoots + hollow chest-beat thumps. Impacts: thump + crack + body jitter.

## UI
Anton (titles), Teko (HUD), Cinzel (names/lore). Slanted bars, gold rules, big kinetic
announcements ("ROUND 1", "FIGHT!", "K.O.").

## Reference concept art
`docs/reference/` contains AI concept art generated from these descriptions. They are **mood and
colour references**; the in-game models are procedural and stylised.
