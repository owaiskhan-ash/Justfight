# Research Notes — Feral Kings

> Purpose: keep the reasoning behind every big decision so that future work (by people **or** AI
> agents) stays consistent. Update this file when a decision changes; never silently drift.

## 1. Engine choice

| Option | Verdict |
| --- | --- |
| Unreal Engine 5.9 web export (WebAssembly + WebGPU) | Real, but **experimental**. Needs a Windows host, a C++ project, Visual Studio and Emscripten SDK 6.0.10 exactly; uses the mobile renderer (no Nanite / VSM / HW ray tracing); builds are large (Epic's template `.wasm` is ~140 MB raw, ~26 MB Brotli). Not buildable in this project's Linux/CI environment. |
| Unreal Pixel Streaming | Needs GPU servers per player and adds input latency — bad for a fighting game on a static website. |
| **Three.js (WebGL 2) — chosen** | Runs everywhere, ships as a single static HTML file, full control over a deterministic 60 Hz loop, custom shaders (fur, grading). |

Sources:
- https://dev.epicgames.com/documentation/unreal-engine/packaging-your-project-for-webassembly
- https://dev.epicgames.com/community/learning/tutorials/k8z03/unreal-engine-getting-started-with-ue-5-9-on-the-web-wasm
- https://ludusengine.com/blog/export-unreal-engine-5-9-game-to-web-browser

If a future team moves to Unreal, everything in `docs/characters/` and the move data is
engine-agnostic (frames at 60 Hz, metres, hit levels) and can be ported 1:1.

## 2. What makes Tekken feel like Tekken

- **Four limb buttons**: 1 = left punch, 2 = right punch, 3 = left kick, 4 = right kick. Directions: f, b, d, u, df, db.
- **Hit levels**: *high* (blocked standing, whiffs over crouchers), *mid* (hits crouchers, must block standing),
  *low* (must block crouching), plus throws and armored "power crush" moves.
- **Guard**: hold back or stay neutral to guard highs/mids; hold down-back to guard lows.
- **3D movement**: tap up/down to sidestep (dodges linear attacks); hold up to jump, hold down to crouch.
- **Juggles**: launcher → air filler → ender. Combo damage scales down per hit.
- **Frame data** at 60 fps: startup / active / recovery, advantage on block and hit. Jabs ≈ i10, launchers ≈ i15.
  Moves worse than −10 on block can be punished.
- **Counter hit**: interrupting an attack gives more damage and stun.
- **Rage + Rage Art**: at low health a cinematic super becomes available (df+1+2), ~20f armored startup,
  very unsafe on block, stronger the lower your health.

Sources: https://ironfistinsights.com/docs/glossary/ · https://wavu.wiki/t/Damage ·
https://www.marianabase.com/2026/02/how-to-play-tekken-8-complete-starter.html ·
https://www.hotspawn.com/tekken/guide/tekken-8-understanding-the-rage-system

**Our original elements** (we are inspired by the genre, not copying assets, names or characters):
wild-animal fighters, fur, roar/chest-beat displays, "Primal Rage" supers, a blood-moon temple stage.

## 3. Game feel ("juice")

- **Hit-stop** is the highest-value effect. Light 3–5f, medium 7f, heavy 10–12f, KO 16f + slow motion.
  Freeze both fighters, **never** freeze input (buffer it).
- Layer on contact: hit-stop + SFX + flash + spark at the contact point (frame 0), then damped,
  directional camera shake (frames 1–2), then knockback.
- Shake should decay (damped), never be constant. Offer a reduce-motion toggle.

Sources: https://gamedesignerx.com/blog/hit-feedback-in-frames-designing-impact-with-hit-stop-shake-and-knockback ·
https://mygamedesign.com/how-do-you-make-melee-combat-feel-crunchy-and-satisfying/ ·
https://www.spritecook.ai/blog/hit-stop-hit-flash-knockback-screen-shake

## 4. Procedural characters (no external 3D assets)

Proven browser pipeline (see https://github.com/senthilnayagam/humans):
1. Describe the body as ~80 SDF primitives (ellipsoids, tapered "round cones"), each **owned by a bone**.
2. Smooth-union them; mesh with **surface nets** (block-culled for speed); Newton-project vertices
   onto the surface; normals from the SDF gradient.
3. **Skin weights** = soft-max of distance to each primitive's bone, then Laplacian diffusion.
4. Paint procedurally in the fragment shader from the **bind-pose position** (crisp stripes without UVs).
5. **Shell fur**: redraw the skinned mesh N times pushed along normals; keep only "strand" pixels
   (hashed cells), darker at the root, drooping with gravity.
   (https://threejsdemos.com/demos/shaders/fur)

Why not downloaded models? Rigged anthropomorphic fighters with attack sets are not available under a
clean licence, and code-defined characters are fully editable and reproducible.

## 5. Animation

Keyframes are **pose targets**, not joint angles: hand/foot positions solved with analytic two-bone IK.
This makes moves easy to author and read ("right foot to head height, 0.9 leg-lengths forward"),
and works across very different body proportions.

## 6. Rendering & audio

- Render order: HDR half-float target (4× MSAA) → bloom (threshold ≈ 1.0) → OutputPass (ACES tone map +
  sRGB) → grade (vignette, chromatic aberration on impact, grain).
  (https://threejsresources.com/guides/color-management)
- All SFX and music are synthesised with Web Audio (noise bursts, pitch-swept thumps, formant roars,
  taiko loop) → zero audio files, no repetition fatigue thanks to random pitch jitter.

## 7. Animal research for character design

- **Bengal tiger**: explosive sprint and pounce, retractable claws up to ~10 cm, strong hind legs,
  flexible shoulders, camouflage stripes unique per individual. → agile, combo and claw pressure, leaps.
- **Silverback gorilla**: 140–200 kg, huge shoulders and long forearms, grappling strength, knuckle
  posture, chest-beat display signals size. → heavy, armored, big damage, grabs and slams.
- **Tiger-style kung fu**: claw hand, grab-and-rip, flow punch → claw → palm, low kicks, front sweep.
- **Muay Thai**: teep, shin roundhouse (hip rotation), rising and flying knees.

Sources: https://animalbattlestats.com/stats/gorilla · https://shaolintemplechina.com/tiger-style-kung-fu-traning/ ·
https://en.wikipedia.org/wiki/Roundhouse_kick

## 8. Human ronin research: Ren

- BKA equipment reference: keikogi training jacket, wide pleated hakama and an obi supporting the sword. Its kata description emphasises economical posture and the draw/cut, main cut, finishing motion and re-sheathing sequence.
- Source read: https://www.britishkendoassociation.com/iaido/
- The Met katana record (91.2.61) describes a curved blade worn edge-up in a waist sash, with steel, wood, lacquer, ray skin, silk and mixed-metal furniture. Its example has a 66.7 cm cutting edge and 1.6 cm curvature.
- Source: https://www.metmuseum.org/art/collection/search/21894 (collection search excerpt; full page fetch was unavailable).
- The Met's tsuba record (36.120.63) describes a guard placed between blade and grip to protect the hands, approximately 7.8 x 7.3 cm.
- Source: https://www.metmuseum.org/art/collection/search/30065
- Adaptation: original character, crest, colour scheme and fictional fighting school. Curved blade with visible temper line, gold guard, braided grip and lacquer saya; no gore. Human attire is simplified for clean game silhouettes, not presented as a historically exact reconstruction or martial-arts instruction.
- Full art/gameplay/engineering brief: `docs/characters/ren.md`.
