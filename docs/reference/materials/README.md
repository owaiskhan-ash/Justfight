# Ren Material Sources

Run `npx tsx scripts/export-ren-materials.ts` to regenerate the exact cotton diffuse and tangent-space normal maps used by the runtime material in `src/game/characters/ren/materials.ts`.

- `ren-cotton-basecolor.png`: seamless grayscale cotton twill; tinted by the active outfit palette. Interpret as sRGB.
- `ren-cotton-normal.png`: tangent-space thread normal map. Interpret as linear data, never sRGB.
- The hakama pleats and garment folds are geometry, not painted lighting.
- Wave embroidery is generated from garment UVs in the material shader, so palette changes also change the embroidery.
- Katana steel, blade ridge, bevel, hamon, guard, hilt braid and saya use separate geometry and physical materials. The hand-painted concept image is a reference, not a fake 3D model or baked screenshot.

The PNGs are portable source exports. The browser generates the same maps locally as Three.js DataTextures, preserving the single-file build and headless simulation compatibility.