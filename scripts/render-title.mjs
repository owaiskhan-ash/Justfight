/** Render the real menu pose once for devices without hardware WebGL acceleration.
 * Start Vite, then run `node scripts/render-title.mjs`. No UI or backdrop in the plate.
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.on('pageerror', (e) => console.error(e));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await page.route('**/render-title.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Render</title>' }),
  );
  await page.goto('http://localhost:5173/render-title.html');
  const pixels = await page.evaluate(async () => {
    const { REN } = await import('/src/game/characters/ren.ts');
    const { FighterModel } = await import('/src/game/model/fighterModel.ts');
    const { RenStudio } = await import('/src/game/render/renStudio.ts');
    const { buildBloodMoonEnv } = await import('/src/game/render/env.ts');
    const { WebGLRenderer, ACESFilmicToneMapping } = await import('/node_modules/.vite/deps/three.js');
    const renderer = new WebGLRenderer({ alpha: true, antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    await REN.model.surface.ready;
    const model = new FighterModel(REN, 0, 0);
    const studio = new RenStudio(model, buildBloodMoonEnv(renderer));
    studio.show();
    renderer.setSize(160, 100);
    studio.render(renderer, 0);
    const c = studio.camera;
    c.clearViewOffset();
    c.aspect = 1.28 / 1.36;
    c.fov = (360 / Math.PI) * Math.atan((Math.tan((c.fov * Math.PI) / 360) * 1.36) / 0.96);
    c.updateProjectionMatrix();
    renderer.setSize(1600, 1700);
    renderer.render(studio.scene, c);
    return renderer.domElement.toDataURL('image/webp', 0.96).split(',')[1];
  });
  writeFileSync('src/assets/ren-menu.webp', Buffer.from(pixels, 'base64'));
} finally {
  await browser.close();
}
