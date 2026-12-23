// Store screenshots: 1280×800 PNGs in docs/store/, made from the real extension. The player is
// the test fixture (a stand-in player with a silent track, so no real YouTube content); each
// capture is placed on a plain background with a caption. Run with `npm run store-screenshots`.
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = readFileSync(path.join(root, 'test/fixture.html'), 'utf8');
const out = path.join(root, 'docs', 'store');
mkdirSync(out, { recursive: true });

const W = 1280;
const H = 800;
const png = (buf) => `data:image/png;base64,${buf.toString('base64')}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  viewport: { width: 640, height: 360 },
  deviceScaleFactor: 2,
});
try {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const id = new URL(worker.url()).host;
  await context.route(/^https?:\/\/www\.youtube\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: fixture }),
  );

  const page = await context.newPage();
  async function openPlayer() {
    await page.setViewportSize({ width: 640, height: 360 });
    await page.goto('https://www.youtube.com/watch?v=demo');
    await page.evaluate(() => window.ready);
    await page.addStyleTag({
      content: `.ytp-settings-menu { display: none; }
        #movie_player { background: radial-gradient(circle at 30% 40%, #3a4a6b, #0d1117 70%); }`,
    });
    await page.waitForTimeout(200);
    await page.mouse.move(320, 180);
  }
  const player = () => page.locator('#movie_player').screenshot();

  // 1. Scroll up twice: two 10 s skips that add up.
  await openPlayer();
  await page.evaluate(() => (document.getElementById('main').currentTime = 32));
  for (let i = 0; i < 2; i++) {
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(350);
  }
  const skipShot = await player();

  // 2. Scroll down: back 10 s.
  await openPlayer();
  await page.evaluate(() => (document.getElementById('main').currentTime = 75));
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(350);
  const backShot = await player();

  // 3. A slow sideways swipe: the trackpad as the timeline (the default mode).
  await openPlayer();
  await page.evaluate(() => (document.getElementById('main').currentTime = 20));
  for (let i = 0; i < 24; i++) {
    await page.mouse.wheel(12, 0);
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(150);
  const timelineShot = await player();

  // 4. The options page.
  await page.setViewportSize({ width: 440, height: 200 });
  await page.goto(`chrome-extension://${id}/options.html`);
  await page.waitForFunction(() => document.getElementById('skipForward').value !== '');
  const optionsShot = await page.screenshot({ fullPage: true });
  const optionsH = await page.evaluate(() => document.documentElement.scrollHeight);

  const shots = [
    {
      name: 'store-1-skip',
      title: 'Scroll over a video to skip',
      text: 'Scroll up to jump forward, down to jump back. Quick skips add up, and a small panel shows where you landed.',
      img: skipShot,
    },
    {
      name: 'store-2-back',
      title: 'No clicking, no arrow keys',
      text: 'Missed something? Scroll down over the player and you are 10 seconds back. Both lengths can be set separately.',
      img: backShot,
    },
    {
      name: 'store-3-timeline',
      title: 'Your trackpad is the timeline',
      text: 'Swipe sideways to scrub through the video: a little to move a little, all the way across for a quarter of it.',
      img: timelineShot,
    },
  ];

  // Composed at 1× so the PNGs are exactly 1280×800, as the store requires.
  const composer = await chromium.launch({ channel: 'chromium' });
  const flat = await composer.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const compose = async (name, body) => {
    const c = await flat.newPage();
    await c.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      * { box-sizing: border-box; }
      html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #f4f5f7; color: #1f2328;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }
      .caption { position: absolute; left: 80px; top: 56px; width: 1120px; }
      h1 { margin: 0 0 10px; font-size: 36px; font-weight: 650; letter-spacing: -0.01em; }
      p { margin: 0; font-size: 20px; line-height: 1.45; color: #57606a; }
      img { display: block; border-radius: 12px; box-shadow: 0 14px 44px rgba(15, 20, 30, 0.22); }
    </style></head><body>${body}</body></html>`);
    await c.waitForTimeout(300);
    await c.screenshot({ path: path.join(out, `${name}.png`) });
    await c.close();
    console.log(`wrote docs/store/${name}.png`);
  };

  // Player captures are 640×360 CSS px (16:9); shown at 960×540 under the caption.
  for (const s of shots) {
    await compose(s.name, `<div class="caption"><h1>${esc(s.title)}</h1><p>${esc(s.text)}</p></div>
      <img src="${png(s.img)}" style="position:absolute; left:160px; top:210px; width:960px; height:540px" alt="">`);
  }

  // Options page beside a short caption; scaled to fit the 800 px height.
  const scale = Math.min(1.25, 620 / optionsH);
  await compose('store-4-options', `<div class="caption" style="width:520px; top:120px">
      <h1>Set it up your way</h1>
      <p>Skip lengths for each direction, invert the scroll direction, choose what sideways swipes do, and move or resize the panel. Turn it on or off with one click on the toolbar icon.</p></div>
    <img src="${png(optionsShot)}" style="position:absolute; right:110px; top:${Math.round((H - optionsH * scale) / 2)}px; width:${Math.round(440 * scale)}px; height:${Math.round(optionsH * scale)}px" alt="">`);
  await composer.close();
} finally {
  await context.close();
}
