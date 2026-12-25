# Verification

## Commands

```bash
npx tsc --noEmit -p .
npx tsx scripts/validate-roster.ts
npx tsx scripts/frame-data.ts
npx tsx scripts/export-ren-materials.ts
npx tsx scripts/sim.ts 36 normal all
npx tsx scripts/sim.ts 18 hard all
npm run build
npx playwright install --with-deps chromium
node scripts/verify-browser.mjs
npm audit
```

`verify-browser.mjs` uses the built single-file application, not the dev server. It captures temporary `.qa/` images and enables the existing `?debug` API to advance the actual 60 Hz loop deterministically between real browser keyboard/touch inputs.

## Ren Integration Results

- TypeScript and production build: passed.
- Structural/rig/combat regression: 3 fighters, 61 normal attacks, 2,512 sampled poses, 856 rigid-blade checks, both palettes and all three Rage cinematics passed.
- 36 Normal CPU matches across Raja/Magnus, Raja/Ren and Magnus/Ren: 0 invalid/stuck states; every move used. Wins: Raja 14, Magnus 11, Ren 11. These are small-sample sanity checks, not proof of competitive balance.
- 18 Hard CPU matches across all three pairings: 0 invalid/stuck states; every move used. Wins: Raja 4, Magnus 7, Ren 7.
- Browser regression: selection, real keyboard sword attacks, df+2 launcher, throw, player-2 numpad attack, mirror costume, full Rage cinematic, KO replay, victory, rematch and pointer pause passed with no browser errors.
- Mobile coverage: emulated Chromium touch at 390 x 844 and 844 x 390, including selection, on-screen sword attack and pause. Physical phone/GPU and physical gamepad hardware are not covered by automated tests.
- Security audit: Vite patched from 7.3.7 to 7.3.8; npm audit reports 0 vulnerabilities for the recorded dependency set.

## Visual Inspection

Use `/viewer.html?c=ren&view=face&shells=0`, `/viewer.html?c=ren&view=q&shells=0&pal=1`, and `/viewer.html?gallery=ren&shells=0` with the dev server to inspect the human face, Moonfall outfit and move silhouettes. The viewer is a development tool; the main game entry remains `src/App.tsx`.