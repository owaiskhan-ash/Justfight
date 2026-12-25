# REN - The Dawn Ronin

## Identity
- Human wandering swordsman, 35, approximately 1.86 m (1.95 m including topknot).
- An original character inspired by the calm, economical samurai archetype, not a replica of Samurai Jack.
- He enters the Blood Moon Tournament to break the curse on the mountain pass he once guarded.
- Quiet, watchful and precise. Victory quote: "Even the longest night yields to dawn."

## Design And Materials
- Lean human proportions, defined cheekbones, natural brown eyes and a compact black topknot.
- Ivory left-over-right wrap jacket, short indigo over-vest, pleated indigo hakama, crimson obi and split sash tails.
- Cotton weave, subtle wave embroidery, cloth seams, shin wraps, split-toe tabi and woven waraji-inspired sandals.
- One curved steel katana, **Daybreak**, with a temper-line hamon, sharpened bevel, brass habaki, pierced sunburst tsuba and diamond-wrapped navy grip.
- Empty oxblood lacquer saya on the left hip; the sword has a separately rendered sheathed hilt for introduction/victory poses.
- Two palettes: **First Light** (ivory/indigo/crimson/gold) and **Moonfall** (charcoal/pearl/teal/silver).

## Research And Adaptation
- The Metropolitan Museum records katana as curved blades longer than 60 cm, worn edge-up in a waist sash. Its example has a 66.7 cm cutting edge and 1.6 cm curvature.
- Reference: https://www.metmuseum.org/art/collection/search/21894
- The BKA describes keikogi, pleated hakama and obi, and the sequence draw/cut, main cut, finishing motion and re-sheathing.
- Reference: https://www.britishkendoassociation.com/iaido/
- Game adaptations: enlarged blade highlight, shortened hakama hem for readable kicks, fictional sunrise crest and non-graphic cinematic cuts. Outdoor sandals are costume, not dojo practice attire.

## Gameplay
- Precision / mid-range fighter. Longer blade reach, lower health, deliberate recoveries.
- Health target: 166. Fast palm checks and hilt strikes at close range; katana cuts require commitment.
- 1 = palm/hilt checks; 2 = blade cuts; 3/4 = kicks. Existing keyboard/gamepad/touch controls remain unchanged.
- Signature launcher: **Rising Dawn** (df+2).
- Homing sweep: **Autumn Wheel** (b+2).
- Armored commitment: **Mountain Divide** (1+2).
- Throw: **Turning Leaf**, a shoulder turn and non-graphic hilt finish.
- Rage Art: **A Thousand Mornings**, a restrained opening, three accelerating cuts and one decisive dash-through.

## Engineering Contract
- No fur shells on skin or clothes; human jaw opening is smaller than the animal fighters.
- Sword grip uses an authored root-space blade orientation and optional two-hand IK, not a detached decorative prop.
- Weapon contact positions and trails use the actual blade transform; blade length does not enlarge the hurtbox.
- The rig, animation, replay and mirror-match pipelines must support the same weapon pose channels.
- Frame data and pairwise simulation results are generated from code, not manually duplicated.

## Reproducible Assets
- Concept: `docs/reference/ren.jpg`; optimised UI artwork: `src/assets/ren-concept.jpg`.
- Runtime cotton diffuse/normal maps: `src/game/characters/ren/materials.ts`.
- Exported texture maps and material conventions: `docs/reference/materials/`.
- Detailed geometry and garment weights: `src/game/characters/ren/model.ts`.
- Katana, braided grip, scabbard and marker positions: `src/game/characters/ren/weapon.ts`.
- Character move/cinematic/AI data: `src/game/characters/ren.ts`.

## Quick Guide
- `U` / 1: fast Open Palm. Follow with `U, I` for a hilt check and Returning Light.
- `I` / 2: longer First Light sword cut. Follow with `I` for Crossing Rivers; duckable opening and punishable recovery keep it honest.
- Hold `S+D`, press `I`: Rising Dawn launcher (when facing right). Forward is opponent-relative.
- Hold `S`, press `K`: Fallen Leaves low sweep. Slow and very unsafe if blocked.
- `U+I`: Mountain Divide, a slow armored sword cut.
- `O`: Turning Leaf throw. `L` at low health: A Thousand Mornings Rage Art.
- Stay near mid-range. Use fast palm checks if rushed; avoid throwing out slow cuts against a waiting opponent.