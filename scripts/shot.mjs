// Usage: node scripts/shot.mjs <name> <query> [wait_ms]  -> .qa/<name>.png of viewer page
import { chromium } from 'playwright';
const [name, query, wait = '2500'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://localhost:5173/viewer.html?${query}`, { waitUntil: 'load', timeout: 120000 });
await page.waitForTimeout(Number(wait));
await page.screenshot({ path: `.qa/${name}.png`, timeout: 120000 });
console.log(name, 'errors:', errors.slice(0, 5));
await browser.close();
