# Architecture — Feral Kings

## Directory Map
```
docs/
  RESEARCH.md              # Engine decision, Tekken mechanics, feel & anatomy research
  GAME_DESIGN.md           # Pillars, modes, controls, rules & feel targets
  ART_DIRECTION.md         # Palette, lighting rig, shading & VFX language
  ADDING_A_CHARACTER.md    # Complete guide for adding future fighters
  FRAME_DATA.md            # Auto-generated frame tables (from scripts/frame-data.ts)
  characters/              # Per-fighter design bibles (raja.md, magnus.md)
  reference/               # Concept art references
scripts/
  sim.ts                   # Headless CPU vs CPU balance & bug simulator
  frame-data.ts            # Generates docs/FRAME_DATA.md from live ROSTER
  validate-roster.ts       # Attacks, poses, rigid blade transforms, palettes and Rage regression tests
  export-ren-materials.ts  # Exports the runtime cotton diffuse/normal maps to PNG
src/
  game/
    types.ts               # Core data schemas (CharacterDef, MoveDef, Pose, CineScript)
    game.ts                # Orchestrator: 60 Hz fixed loop, camera, VFX, audio, KO replay
    anim/
      pose.ts              # Pose blending, track sampling, spin normalization
      rig.ts               # Skeleton + analytic two-bone IK + procedural tail sway
    model/
      sdf.ts               # Ellipsoid & round-cone SDF primitives + boolean carving
      mesher.ts            # Block-culled surface nets + Newton projection + gradient normals
      materials.ts         # Procedural bind-space paint shader + velvet sheen + shell fur
      kit.ts               # Rigid accessories (eyes, fangs, metal) + Verlet cloth ribbons
      fighterModel.ts      # Auto-skinning, weight diffusion, fur shell management
    characters/
      common.ts            # Strike keyframe & geometry helpers
      raja.ts              # Raja (Bengal tiger) sculpt, shader, moves, throw, Rage Art, AI
      magnus.ts            # Magnus (Silverback gorilla) sculpt, shader, moves, throw, Rage Art, AI
      ren.ts               # Ren (Human ronin) sword/palm/kick moves, throw, Rage Art, AI
      ren/                 # Human sculpt, skinned clothing, procedural cotton & detailed katana
      roster.ts            # Roster registry
    combat/
      fighter.ts           # Input buffer, state machine, physics, procedural animation
      match.ts             # Rounds, hit/block/armor/counter/juggle resolution, cinematics
      ai.ts                # Difficulty-scaled personality CPU + Training dummy
    camera/director.ts     # Dynamic side fight camera, orbits, scripted shots, damped shake
    fx/fx.ts               # Dynamic 3D impact lights, shockwave domes, craters, debris, sparks, trails
    stage/
      textures.ts          # Procedural stone diffuse, damp roughness, runes, banners, craters
      stage.ts             # Temple of the Blood Moon sky, archway, braziers, ruins, jungle
    render/
      env.ts               # Procedural Blood-Moon PMREM IBL environment map
      postfx.ts            # HDR half-float composer → bloom → ACES OutputPass → filmic grade
    audio/audio.ts         # Synthesised dynamic Japanese-martial soundtrack + LFE boom/roar SFX
    input/input.ts         # Keyboard (1P/2P), Gamepad API, and multi-touch input
  ui/                      # React HUD, menus, VS splash, move lists, settings, training & touch UI
```

## Simulation & Rendering Loop
- **Fixed 60 Hz combat step** (`STEP = 1/60`) inside `Game.loop()` with clamped accumulator so frame data, hit-stop, input buffering (9 frames), and juggle gravity are 100% deterministic across refresh rates.
- **Render pipeline**: `WebGLRenderer` (ACES Filmic) → `PMREM` Blood-Moon IBL → `HalfFloatType` MSAA `RenderPass` → `UnrealBloomPass` → `OutputPass` → custom filmic color-grade + impact chromatic aberration & radial zoom blur pass.
- **Zero external media dependencies at runtime**: models, textures, fur, VFX, music, and SFX are procedurally generated, bundling into a single static `dist/index.html` via `vite-plugin-singlefile`.

## Human And Weapon Pipeline
- The existing analytic two-bone IK rig now has optional weapon-grip data. It solves the dominant hand first, aims the blade with the `blade` channel, then blends the supporting hand onto the lower grip with `grip.x`.
- `grip.y` selects drawn/sheath presentation. Both channels are standard poses, so move tracks, scripted cinematics and KO recordings preserve them automatically.
- Human cloth meshes share the body skeleton through `AccessoryKit.skinned`. Garment folds are geometry; cotton diffuse/normal maps are reproducible DataTextures; wave embroidery is a palette-aware shader.
- The `weapon` limb queries actual blade base/tip transforms for effects and trails. Combat reach remains explicit frame data; the decorative scabbard does not add attack range or a hurtbox.
- There is no fur-shell cost for human skin or garments. Natural human eyes and smaller jaw animation are separate from animal rendering conventions.
