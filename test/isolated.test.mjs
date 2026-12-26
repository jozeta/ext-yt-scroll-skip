// Tests that would break the shared browser of extension.test.mjs, so each gets its own: disabling the
// extension stops its service worker, and using up Chrome's write quota blocks every later save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function launch(t) {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  });
  t.after(() => context.close());
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  const openOptions = async () => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${id}/options.html`);
    await page.waitForFunction(() => document.getElementById('skipForward').value !== '');
    return page;
  };
  return { context, worker, id, openOptions };
}

test('the OFF badge comes back after the extension is disabled and enabled again', async (t) => {
  const { context, worker, id, openOptions } = await launch(t);
  await worker.evaluate(() => toggleEnabled());

  const extensions = await context.newPage();
  await extensions.goto('chrome://extensions');
  for (const enabled of [false, true]) {
    await extensions.evaluate(([id, on]) => chrome.management.setEnabled(id, on), [id, enabled]);
    await extensions.waitForTimeout(1000);
  }

  const options = await openOptions();
  assert.equal((await options.evaluate(() => chrome.storage.sync.get('enabled'))).enabled, false, 'still off');
  assert.equal(await options.evaluate(() => chrome.action.getBadgeText({})), 'OFF');
});

test('options page says so when the browser refuses to save, and shows the stored value again', async (t) => {
  const { openOptions } = await launch(t);
  const page = await openOptions();
  // Chrome allows 120 sync writes a minute; go past that with real changes.
  await page.evaluate(() => {
    const el = document.getElementById('skipForward');
    for (let i = 1; i <= 140; i++) {
      el.value = i;
      el.dispatchEvent(new Event('change'));
    }
  });
  await page.waitForTimeout(1500); // longer than "Saved" stays up
  assert.equal(await page.textContent('#status'), 'Not saved. Wait a minute and try again.');
  const stored = await page.evaluate(() => chrome.storage.sync.get('skipForward'));
  assert.equal(await page.inputValue('#skipForward'), String(stored.skipForward));
});
