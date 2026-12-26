import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
