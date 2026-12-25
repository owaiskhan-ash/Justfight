# Adding a New Character — Feral Kings Guideline

> This guide is written for both human developers and future AI agents. Following every section
> helps new fighters match **Raja**, **Magnus**, and **Ren** in visual fidelity, anatomy, combat balance,
> cinematic polish, and performance.

## 1. Before writing code — Design Bible
Create `docs/characters/<id>.md` using `docs/characters/raja.md` and `docs/characters/magnus.md` as templates.
Define:
- **Species & silhouette**: must read instantly as a black silhouette (distinct ears/crest/horns/tail/build).
- **Palette**: keep skin/fur, clothing and metal distinct. Animals may have glowing eyes; humans use natural sclera, iris, pupils, eyelids and subtle catchlights, not glowing eyeballs.
- **Gameplay archetype**: e.g., rushdown (Raja), powerhouse/grappler (Magnus), zoner, stance specialist, evasive striker.
- **Health & walk speed**: balance within `160–195` HP and `walkF 0.022–0.032`.
- **Signature moves**: jab string (`1,1,2` or `1,2`), mid poke (`df+1`), launcher (`df+2`), lows (`d+3` / `d+4`), homing move, armor move (`armor: [start, end]`), throw cinematic, and Primal Rage Art (`df+1+2`).
- Optional: generate concept art in `docs/reference/<id>.jpg` and a resized copy (`560x840`) in `src/assets/<id>-concept.jpg`.

## 2. Create `src/game/characters/<id>.ts`
Export a `CharacterDef` (typed in `src/game/types.ts`). Small fighters can live in one file; Ren separates modelling, equipment and materials into `src/game/characters/ren/` for maintainability:

### 2.1 Skeleton (`model.joints`)
Define left-side + centre bind-pose joints in **metres** (standing upright facing `+Z`, ground at `y = 0`):
- Required bones: `hips`, `spine`, `chest`, `neck`, `head`, `jaw`, `clavL`, `uarmL`, `farmL`, `handL`, `thighL`, `shinL`, `footL`.
- Right-side joints (`*R`) are mirrored automatically across `X = 0`.
- Optional tail: set `tailBones: N` and provide `tail0` … `tail(N-1)`.
- Humans can use `jawScale` for smaller jaw motion and `weaponGrip` for root-space blade orientation with a constrained supporting hand.

### 2.2 SDF Body Sculpt (`model.body` & `model.jaw`)
Compose organic anatomy using helpers from `src/game/model/sdf.ts`:
- `ell(bone, tag, center, radii, blendK, rot?)` — ellipsoid
- `cone(bone, tag, start, end, r1, r2, blendK)` — tapered capsule
- `carve(prim)` — smooth subtraction (eye sockets, nostrils)
- `both([...])` — mirrors left-side primitives to right-side bones automatically
- Keep `voxel` around `0.0135–0.015` (~22k–30k verts, meshes in < 600 ms).
- Always separate the lower jaw into `model.jaw` so roars, win poses, and hit reactions animate the mouth cleanly.
- For human faces, a continuously meshed head/jaw surface with jaw-bone weights avoids the visible muzzle seam appropriate to animal faces. Keep a small internal jaw part and use lower jaw rotation.

### 2.3 Paint Masks (`model.classify`) & Procedural Shader (`model.paint`)
- `classify({ p, n, tags, joints })` outputs 8 masks (`belly`, `cloth`, `skin`, `wrap`, `accent`, `dark`, `stripe`, `fur`).
- Set `fur = 0` on cloth, wraps, bare skin, and metal zones so fur shells never poke through garments.
- Set `furLength: 0` for a fur-free fighter. The renderer then skips all fur-shell draws, regardless of the global quality preset.
- `paint` is a GLSL function `vec3 paintColor(vec3 p, vec4 mA, vec4 mB, out float rough)` evaluated in **bind-pose space** (`vRest`), so stripes, scars, cloth folds, and markings deform seamlessly with no UVs.
- Provide at least **2 palettes** (`palettes[0]` default, `palettes[1]` mirror match).

### 2.4 Rigid Accessories (`model.accessories(kit)`)
Use `AccessoryKit` (`src/game/model/kit.ts`) to attach:
- Glowing eyes (`kit.glow(...)`) + pupils + specular catchlights + upper eyelids
- Fangs/teeth on `head` and `jaw`
- Claws/hooves/nails, metal bracers/armbands/belt plates (`kit.metal(...)`)
- Physics-simulated cloth ribbons (`kit.ribbon(...)`)
- Authored pleated trousers, lapels and vests via `kit.skinned(...)`, sharing the body skeleton.
- A real weapon via `kit.weapon`, including blade base/tip markers and an optional sheathed hilt. Use `blade` and `grip` pose channels; never animate a separate disconnected sword.

### 2.5 Poses, Moves & Cinematics
All animations use **pose targets** (`PoseDelta`), not raw joint angles:
- `handL/R`: relative to shoulder in units of arm length
- `footL/R`: in root space in units of leg length (`y = 0` is on the floor)
- `jaw: [open 0..1.35, 0, 0]`
- `blade: [pitch, yaw, roll]` aims the sword in root space, local +Z along the blade. `grip: [support-hand IK blend, drawn 0..1, reserved]` handles one/two-hand transitions and sheathing.
- Use `strike({ ... })` from `src/game/characters/common.ts` for standard attacks, or supply `keys` for spins/flips/sweeps.
- Set `fx`: `'claw'` (triple claw slash + rip SFX), `'sword'` (cyan sword crescents, blade-length trails and steel audio), `'slam'`, `'clap'`, `'shoulder'`, or `'spin'`.
- Set `limb: 'weapon'` on blade attacks so contact effects use the actual weapon transform. Keep `reach`, hit level, startup and recovery explicit so sword range has a fair risk/reward trade-off.
- Author `throwScript` and `rageScript` (`CineScript`) with `attacker`, `victim`, `hits`, `camera` shots, `release`, and `roars`. Keep camera shots off-axis so neither fighter's back blocks the action.

### 2.6 AI Profile (`ai`)
Fill `aggression`, `sidestep`, `throwRate`, `lowRate`, `pressure`, `pokes`, `punishFast`, `punishBig`, and `juggle` so the CPU plays true to the character's identity.

## 3. Register the Character
1. Import and add the fighter to `ROSTER` in `src/game/characters/roster.ts`.
2. Add its concept art to `CHARACTER_ART` in `src/ui/characterArt.ts`. Selection and versus screens share this registry.
3. If the species needs a new vocal timbre, add a voice branch to `roar()` in `src/game/audio/audio.ts` and extend `CharacterDef['voice']` in `src/game/types.ts`.

## 4. Verify & Update Data
Run all checks before committing:
```bash
npx tsc --noEmit
npx tsx scripts/validate-roster.ts   # all attacks, poses, palettes, weapon transforms and Rage cinematics
npx tsx scripts/frame-data.ts        # updates docs/FRAME_DATA.md
npx tsx scripts/sim.ts 36 normal all # includes every unique roster pairing, swapping sides
npm run build                        # verify single-file production bundle
```
Also inspect the new character visually in the dev viewer (`/viewer.html?c=<id>&view=face&shells=12` and `/viewer.html?gallery=<id>&shells=0`).
