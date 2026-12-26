# Ren: The Dawn Fist

![Game render and close-ups of the palm and fist](ren-preview.jpg)

Ren is a human practitioner of Dawn School Kempo. He carries no weapon. His lead hand checks an opponent with the heel of the palm. His rear hand chambers a straight punch. The silhouette combines a tied topknot, a red headband, a single laced shoulder guard, a wrap-front indigo gi and pleated hakama. First Light and Moonfall use the same skeleton but different cloth, bindings and metal.

## Inspecting Ren

From the title, choose **Inspect Ren** or press **V**. Select **Hand** and use left/right to compare the fighting stance, left palm strike, right punch, grab and two-fist guard. Drag to orbit. Zoom, reset or choose another focus with the buttons, and use Escape to return. These are poses from the actual gameplay rig, not images. The title reverses the lead for composition. On software rasterizers only, the idle menu uses a pre-render of that same model and the inspector renders on demand.

In the Hand view, select **Left** or **Right** and drag **Finger curl** to see the bones close from an open hand to a fist. Reset restores the selected pose.

Developer views with `npm run dev`:

- `/viewer.html?c=ren&view=handL&yaw=-17` (palm)
- `/viewer.html?c=ren&view=handL&yaw=155` (back of hand and nails)
- `/viewer.html?c=ren&view=handR&move=cut&f=13` (punch, original move ID retained for compatibility)
- `/viewer.html?c=ren&view=portrait&pal=1&move=intro&f=26` (Moonfall salute)
- `/viewer.html?gallery=ren` (first active frames)

## Model and rig

`src/game/characters/ren/ren.mesh.json` stores the shaped human skin, joint landmarks, UV maps, ambient occlusion, eyelid deltas, eye geometry, teeth and brows. Only exposed upper-body geometry is retained. The sleeves follow the upper arms, bindings follow forearm twist, and the jacket and trousers use the same game skeleton, without underlying skin on the covered lower body. The hair, crest, cloth and armor are generated in Three.js. All assets are local and inlined in the release.

Each hand has a wrist, four metacarpals, three segments per long finger, and a thumb metacarpal plus its two phalanges. The tips are terminal landmarks. The arm IK sets the wrist position. `hands.ts` then applies a mirrored anatomical frame derived from the actual bind landmarks. `handLR` and `handRR` encode extension, deviation and roll in radians. `fingersL` and `fingersR` encode curl, splay and thumb opposition. The controls blend with the rest of the keyframes and are saved in KO replay snapshots. This is a game skeleton, not a simulation of every individual human bone.

## Source assets

The humanoid base is derived from MakeHuman hm08. The base mesh, default weights, morph targets, expression units and landmark cubes are [MPFB2 data](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data) under [CC0 1.0, sections C and D](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/LICENSE.md). Original asset credits: Data Collection AB, Joel Palmius, Jonas Hauquier and the MakeHuman team. No MPFB program code is included.

The [MakeHuman system assets pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), also CC0, supplies young_asian_male and middleage_asian_male diffuse maps, high-poly eyes, brown_eye, eyebrow012 and teeth_base. The custom blend, skin mask, palm line atlas, contact shadows, remapped rig, fitted outfit and animations are specific to this fighter.

## Rebuilding

The bake is optional. To reproduce it, use the MPFB2 revision above and `makehuman_system_assets_cc0.zip` linked on the pack page. In a Python 3 environment with `numpy`, `scipy`, `Pillow`, `trimesh` and `embreex` installed, run:

```sh
python3 scripts/bake-ren.py /path/to/mpfb2 /path/to/makehuman_system_assets_cc0.zip
```

To refresh the idle software-rendering plate after a visual change, install Playwright Chromium, run Vite on port 5173, then run `node scripts/render-title.mjs`.

## Checks

```sh
npx tsc --noEmit
npx tsx scripts/validate-hands.ts
npx tsx scripts/validate-roster.ts
npx tsx scripts/frame-data.ts
npx tsx scripts/sim.ts 36 normal all
npx tsx scripts/sim.ts 18 hard all
npm run build
node scripts/verify-browser.mjs
```