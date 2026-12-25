# Game Design Document — FERAL KINGS: Tournament of the Blood Moon

## 1. Pillars
1. **Weight** — every hit freezes, shakes and sparks; heavy animals feel heavy.
2. **Readability** — silhouettes, hit levels and states are readable at a glance.
3. **Cinema** — intros, launcher slow-mo, Primal Rage Arts and KO replays are directed shots.
4. **Depth with few buttons** — Tekken-style 4 limbs + directions; easy to start, deep to master.

## 2. Modes
- **Arcade** (1P vs CPU: Easy / Normal / Hard)
- **Versus** (2 players, one keyboard or gamepads)
- **Training** (dummy settings, hitbox view, live frame data, refilling health)
- **Watch** (CPU vs CPU exhibition — also the attract mode)

## 3. Controls
| Action | Player 1 | Player 2 | Gamepad |
| --- | --- | --- | --- |
| Move | A / D | ← / → | D-pad / stick |
| Jump (hold) · sidestep (tap) | W | ↑ | up |
| Crouch (hold) · sidestep (tap) | S | ↓ | down |
| 1 Left punch | U | Numpad 4 (or `[`) | X / □ |
| 2 Right punch | I | Numpad 5 (or `]`) | Y / △ |
| 3 Left kick | J | Numpad 1 (or `;`) | A / ✕ |
| 4 Right kick | K | Numpad 2 (or `'`) | B / ○ |
| Throw (1+3) | O | Numpad 6 (or `=`) | LB |
| Primal Rage Art (in rage) | L | Numpad 3 (or `-`) | RB / RT |
| Pause | Esc | Esc | Start |

Forward/back are relative to where the opponent is on screen. Double-tap forward = dash,
double-tap back = backdash.

## 4. Core systems
- **Guard**: standing idle or holding back blocks high + mid. Down-back blocks low.
  Crouching ducks highs; mids beat crouch guard.
- **Throws**: beat guard; can be ducked; broken by pressing 1 or 2 in the first 14 frames of the grab.
- **Counter hit**: hitting a move during its startup/active → +25% damage, +stun, "COUNTER".
- **Armor**: some moves absorb one high/mid hit (lows break armor).
- **Juggle**: launchers put the opponent airborne. Each extra hit is scaled
  (100% → 80 → 70 → 60 → 50 → 40 → floor 35%) and gravity grows so juggles end.
- **Knockdown / wake-up**: knocked fighters are invulnerable until they stand; press a direction to
  roll aside.
- **Primal Rage**: below 25% health: +10% damage, red aura, one Rage Art (df+1+2 or the Rage key).
  Armored startup, −18 on block, cinematic if it connects, more damage the lower your health.
- **Rounds**: first to 2; 60-second timer; time-over = more health % wins.

## 5. Camera
Side view perpendicular to the line between fighters (rotates with sidesteps, never flips sides),
zooms with distance, gets lower and closer on launchers. Shots: title orbit, character select focus,
intro (one shot per fighter + wide), Rage Art (scripted), KO slow-motion orbit, winner portrait.

## 6. Feel values (60 fps)
| Event | Hit-stop | Shake |
| --- | --- | --- |
| Light hit | 5 | small |
| Medium hit | 8 | medium |
| Heavy / launcher | 11 | large + directional kick |
| Block | 4–6 | tiny |
| Counter | +3 | +flash |
| KO | 18 + 0.25× slow-mo | large |

## 7. Stage
**Temple of the Blood Moon** — circular carved stone platform in a jungle night; broken pillars,
braziers, fireflies, mist, a giant blood-orange moon. Radius ≈ 8 m.

## 8. Accessibility & performance
Quality presets (High / Medium / Low): fur shell count, bloom, shadow size, pixel ratio.
Reduce-motion toggle (less shake, no chromatic aberration). Touch controls on touch screens.
