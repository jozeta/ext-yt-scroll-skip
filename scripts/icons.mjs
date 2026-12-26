// Draws icons/icon-<size>.png from icons/icon.svg. Run with `npm run icons` after changing the SVG.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const dir = new URL('../icons/', import.meta.url);
const src = `data:image/svg+xml;base64,${readFileSync(new URL('icon.svg', dir)).toString('base64')}`;
const browser = await chromium.launch({ channel: 'chromium' });
for (const size of [16, 32, 48, 128]) {
  // A new page per size: resizing one page can leave a torn screenshot.
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}img{display:block}</style><img width="${size}" height="${size}" src="${src}">`);
  await page.screenshot({ path: fileURLToPath(new URL(`icon-${size}.png`, dir)), omitBackground: true });
}
await browser.close();
