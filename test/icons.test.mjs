import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url));

test('the manifest has 16, 32, 48 and 128 px icons, each really that size and in the store zip', () => {
  const manifest = JSON.parse(read('manifest.json'));
  const packaged = read('scripts/package.sh').toString();
  for (const icons of [manifest.icons, manifest.action.default_icon]) {
    assert.deepEqual(Object.keys(icons), ['16', '32', '48', '128']);
    for (const [size, file] of Object.entries(icons)) {
      const png = read(file); // width and height are at bytes 16 and 20 of a PNG
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(size), Number(size)], file);
      assert.ok(packaged.includes(file), `${file} is packaged`);
    }
  }
});

test('every icon size shows the whole of icons/icon.svg', async (t) => {
  const browser = await chromium.launch({ channel: 'chromium' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const url = (type, file) => `data:image/${type};base64,${read(file).toString('base64')}`;
  for (const size of [16, 32, 48, 128]) {
    const difference = await page.evaluate(
      async ([size, ...sources]) => {
        const [png, svg] = await Promise.all(
          sources.map(async (src) => {
            const img = new Image(size, size);
            img.src = src;
            await img.decode();
            const canvas = new OffscreenCanvas(size, size).getContext('2d');
            canvas.drawImage(img, 0, 0, size, size);
            return canvas.getImageData(0, 0, size, size).data;
          }),
        );
        return png.reduce((sum, value, i) => sum + Math.abs(value - svg[i]), 0) / png.length;
      },
      [size, url('png', `icons/icon-${size}.png`), url('svg+xml', 'icons/icon.svg')],
    );
    assert.ok(difference < 3, `icon-${size}.png differs from the SVG by ${difference.toFixed(1)} of 255 on average`);
  }
});
