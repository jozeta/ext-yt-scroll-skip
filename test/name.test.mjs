// The display name in the store, the toolbar and the options page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const NAME = 'Scroll Skip for YouTube';

test('the manifest name is the store name', () => {
  const m = JSON.parse(read('manifest.json'));
  assert.equal(m.name, NAME);
  assert.ok(m.action.default_title.startsWith(`${NAME}:`));
  assert.equal(m.browser_specific_settings.gecko.id, 'yt-scroll-skip@zetterstrom', 'Firefox ID unchanged');
});

test('the options page and the toolbar title use the store name', () => {
  assert.match(read('options.html'), new RegExp(`<title>${NAME} options</title>`));
  assert.match(read('background.js'), new RegExp(`title: \`${NAME}: `));
});
