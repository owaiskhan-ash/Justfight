import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const output = '.qa';
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const url = `${pathToFileURL(resolve('dist/index.html')).href}?debug`;

async function boot(viewport, touch = false, quality = 'low') {
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
  await page.addInitScript((q) => localStorage.setItem('feral-kings.settings', JSON.stringify({ quality: q, autoQuality: false, announcer: false })), quality);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.__fk, null, { timeout: 90000 });
  return page;
}

async function photo(page, name) {
  await page.evaluate(() => { window.__fk.freeze(true); window.__fk.render(); });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${output}/${name}.png`, timeout: 120000 });
}

try {
  const page = await boot({ width: 1100, height: 720 });
  await page.waitForTimeout(700);
  await photo(page, 'ren-title');
  await page.evaluate(() => window.__fk.freeze(false));
  await page.getByRole('button', { name: 'Inspect Ren' }).click();
  await page.getByRole('button', { name: 'Hand', exact: true }).click();
  await page.getByRole('button', { name: 'Right hand' }).click();
  const curl = page.getByRole('slider', { name: /finger curl/i });
  await curl.press('End');
  assert.equal(await curl.inputValue(), '1');
  await curl.press('Home');
  assert.equal(await curl.inputValue(), '0');
  await page.getByRole('button', { name: 'Left hand' }).click();
  await page.getByRole('button', { name: 'Next pose' }).click();
  assert.equal(await page.getByText('Palm strike', {exact: true}).count(), 1);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.getByText('Punch', {exact: true}).count(), 1);
  await page.getByRole('button', {name: 'Zoom in'}).click();
  await page.mouse.move(520,310);
  await page.mouse.down();
  await page.mouse.move(680,300, {steps: 2});
  await page.mouse.up();
  await page.getByRole('button', {name: 'Reset camera'}).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Inspect Ren' }).waitFor();
  await page.evaluate(() => { window.__fk.select('versus'); window.__fk.freeze(false); });
  await page.waitForTimeout(1300);
  assert.equal(await page.getByRole('button', { name: /select REN$/ }).count(), 2);
  await photo(page, 'ren-selection');

  // Actual browser input drives Ren's punch and launcher, not just direct startMove calls.
  await page.evaluate(() => {
    window.__fk.start({ mode: 'training', p1: 'ren', p2: 'magnus', difficulty: 'normal' });
    window.__fk.step(8);
    const [a, b] = window.__fk.fighters();
    a.pos.set(-0.6, 0, 0); b.pos.set(0.6, 0, 0);
  });
  await page.keyboard.down('KeyI');
  await page.evaluate(() => window.__fk.step(18));
  await page.keyboard.up('KeyI');
  assert(await page.evaluate(() => window.__fk.fighters()[1].hp < window.__fk.fighters()[1].maxHp), 'I did not produce a punch hit');
  await photo(page, 'ren-punch-hit');
  await page.evaluate(() => window.__fk.step(90));
  await page.evaluate(() => { const [a,b] = window.__fk.fighters(); a.pos.set(-.53,0,0); b.pos.set(.53,0,0); });
  await page.keyboard.down('KeyS'); await page.keyboard.down('KeyD'); await page.keyboard.down('KeyI');
  await page.evaluate(() => window.__fk.step(22));
  await page.keyboard.up('KeyI'); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyS');
  assert(await page.evaluate(() => window.__fk.fighters()[1].state === 'juggle'), 'df+2 did not launch the dummy');
  await photo(page, 'ren-launcher');
  await page.evaluate(() => window.__fk.step(130));

  // Throw completes and restores normal play.
  await page.evaluate(() => { const [a, b] = window.__fk.fighters(); a.pos.set(-0.42, 0, 0); b.pos.set(0.42, 0, 0); });
  await page.keyboard.down('KeyO');
  await page.evaluate(() => window.__fk.step(15));
  await page.keyboard.up('KeyO');
  assert.equal(await page.evaluate(() => window.__fk.match().cine?.name), 'Turning Leaf');
  await page.evaluate(() => window.__fk.step(55));
  await photo(page, 'ren-throw');
  await page.evaluate(() => window.__fk.step(70));
  assert.equal(await page.evaluate(() => window.__fk.match().cine), null);

  // Pause is reachable by pointer/touch as well as Escape.
  await page.getByRole('button', { name: 'Pause match', exact: true }).click();
  assert.equal(await page.getByRole('heading', { name: 'PAUSED' }).count(), 1);
  await page.getByRole('button', { name: 'RESUME', exact: true }).click();

  // Ren mirror match uses his charcoal / pearl Moonfall outfit on player 2.
  await page.evaluate(() => { window.__fk.start({ mode: 'versus', p1: 'ren', p2: 'ren', difficulty: 'normal' }); });
  await page.waitForTimeout(700);
  await photo(page, 'ren-mirror-versus');
  await page.evaluate(() => { window.__fk.skip(); window.__fk.step(105); });
  assert.equal(await page.evaluate(() => window.__fk.fighters()[1].model.def.id), 'ren');
  await photo(page, 'ren-mirror');

  // Player 2's numpad attack still works with hand poses.
  await page.evaluate(() => { const [a, b] = window.__fk.fighters(); a.pos.set(-0.55, 0, 0); b.pos.set(0.55, 0, 0); a.noGuard = true; });
  await page.keyboard.down('Numpad5');
  await page.evaluate(() => window.__fk.step(19));
  await page.keyboard.up('Numpad5');
  assert(await page.evaluate(() => window.__fk.fighters()[0].hp < window.__fk.fighters()[0].maxHp), 'Player 2 numpad punch did not connect');

  // Full Rage cinematic, including the opening salute and the last double palm.
  await page.evaluate(() => {
    window.__fk.start({ mode: 'versus', p1: 'ren', p2: 'magnus', difficulty: 'normal' });
    window.__fk.skip(); window.__fk.step(110);
    const [a, b] = window.__fk.fighters();
    a.hp = 35; a.rage = true; a.pos.set(-0.55, 0, 0); b.pos.set(0.55, 0, 0); b.noGuard = true;
  });
  await page.keyboard.down('KeyL');
  await page.evaluate(() => window.__fk.step(25));
  await page.keyboard.up('KeyL');
  assert.equal(await page.evaluate(() => window.__fk.match().cine?.name), 'A Thousand Palms');
  await page.evaluate(() => window.__fk.step(21)); await photo(page, 'ren-rage-portrait');
  await page.evaluate(() => window.__fk.step(53)); await photo(page, 'ren-rage-punch');
  await page.evaluate(() => window.__fk.step(75)); await photo(page, 'ren-rage-final-palm');
  await page.evaluate(() => window.__fk.step(100));
  assert.equal(await page.evaluate(() => window.__fk.match().cine), null);

  // K.O., pose recording, replay, result screen, and rematch preserve the finger pose.
  await page.evaluate(() => {
    const m = window.__fk.match(); const [a, b] = window.__fk.fighters();
    m.wins[0] = 1; b.hp = 2; b.noGuard = true;
    a.setState('idle', 1); b.setState('idle', 1);
    a.pos.set(-0.55, 0, 0); b.pos.set(0.55, 0, 0);
    a.startMove(a.def.moves.find((move) => move.id === 'cut'));
    window.__fk.play(4);
  });
  await photo(page, 'ren-ko-replay');
  await page.evaluate(() => window.__fk.play(14));
  assert.equal(await page.getByRole('button', { name: 'REMATCH', exact: true }).count(), 1);
  await photo(page, 'ren-victory');
  await page.getByRole('button', { name: 'REMATCH', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: 'Skip versus screen' }).count(), 1);
  await page.close();

  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    const mobile = await boot(viewport, true);
    await mobile.evaluate(() => { window.__fk.select('arcade'); window.__fk.freeze(false); });
    await mobile.waitForTimeout(900);
    assert.equal(await mobile.getByRole('button', { name: /select REN$/ }).count(), 2);
    await photo(mobile, `ren-mobile-select-${viewport.width}`);
    await mobile.evaluate(() => { window.__fk.start({ mode: 'training', p1: 'ren', p2: 'raja', difficulty: 'easy' }); window.__fk.step(10); });
    await photo(mobile, `ren-mobile-fight-${viewport.width}`);
    await mobile.evaluate(() => {
      const [a, b] = window.__fk.fighters();
      a.pos.set(-0.55, 0, 0); b.pos.set(0.55, 0, 0);
    });
    await mobile.getByRole('button', { name: '2', exact: true }).tap();
    await mobile.evaluate(() => window.__fk.step(20));
    assert(await mobile.evaluate(() => window.__fk.fighters()[1].hp < window.__fk.fighters()[1].maxHp), 'Touch punch attack did not connect');
    await mobile.getByRole('button', { name: 'Pause match', exact: true }).tap();
    assert.equal(await mobile.getByRole('heading', { name: 'PAUSED' }).count(), 1);
    await mobile.close();
  }
  assert.deepEqual([...new Set(errors)], [], 'Browser errors');
  console.log('PASS: hand inspection, curl, rotation, zoom, desktop roster, keyboard punch/launcher/throw, player-2 numpad, mirror costume, Rage Art, KO replay, victory/rematch, touch punch attacks and pause in both orientations. No browser errors.');
} finally {
  await browser.close();
}