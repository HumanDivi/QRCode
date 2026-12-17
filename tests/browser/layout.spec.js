// What a person sees should stay put when only the link changes, in the preview and in the
// files: the border, the size of the image, and that it scans. Run with: npm run test:browser
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers.js');

const LINKS = ['g.co', 'google.com', 'example.com/menu/table-12?lang=en', 'https://example.com/events/annual-symposium-2027/registration?utm_source=qr&utm_medium=print&utm_campaign=poster'];

let site, browser, page;
test.before(async () => { site = await H.serve(); browser = await H.launch(); page = await H.openApp(browser, site); });
test.after(async () => { await browser.close(); site.close(); });

// the border in the on-screen preview, as a share of its width
async function previewBorder() {
  await page.waitForTimeout(250);
  return page.evaluate(() => {
    const c = document.getElementById('preview'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height / 2 | 0).data;
    let best = c.width;
    for (let y = 0; y < (c.height / 2 | 0); y++) for (let i = 0; i < best; i++) { const k = (y * c.width + i) * 4; if (d[k] < 128 && d[k + 3] > 128) { best = i; break; } }
    return best / c.width;
  });
}

test('the preview border is the same for any link, for every frame', async () => {
  await page.click('.dtab[data-tab="frame"]');
  const frames = await page.$$eval('#frame-styles .opt', els => els.map(e => e.dataset.value));
  for (const fr of frames) {
    await page.click(`#frame-styles .opt[data-value="${fr}"]`);
    const shares = [];
    for (const link of LINKS) { await page.fill('#f-url-url', link); shares.push(await previewBorder()); }
    // the shortest links make codes so small that the 1-dot minimum sets the border
    const free = fr === 'none' || fr === 'pill' ? shares.slice(1) : shares.slice(2);
    const spread = Math.max(...free) - Math.min(...free);
    assert.ok(spread < 0.006, `${fr}: preview border goes from ${(Math.min(...free) * 100).toFixed(1)}% to ${(Math.max(...free) * 100).toFixed(1)}% of the width`);
  }
  await page.click('#frame-styles .opt[data-value="none"]');
});

test('downloads keep their border for any link, and are exactly the size asked for', async () => {
  await page.click('#size-box summary');
  for (const px of [512, 1024, 2048]) {
    await page.fill('#px-input', String(px)); await page.press('#px-input', 'Tab');
    const borders = [];
    for (const link of LINKS.slice(1)) {
      await page.fill('#f-url-url', link);
      const want = await page.evaluate(() => FreeQR.currentPayload());
      const img = H.pixels(await H.download(page, 'png'));
      assert.equal(img.width, px); assert.equal(img.height, px);
      assert.equal(H.decode(img), want, `${px}px ${link}: does not scan`);
      borders.push(H.borderPx(img) / px);
    }
    const spread = Math.max(...borders) - Math.min(...borders);
    // every module gets the same whole number of pixels, which moves the border by up to a
    // quarter pixel per dot: noticeable only in small images
    assert.ok(spread < (px < 1000 ? 0.03 : 0.015), `${px}px: border goes from ${(Math.min(...borders) * 100).toFixed(1)}% to ${(Math.max(...borders) * 100).toFixed(1)}% of the image`);
  }
});

test('the margin slider changes the border, and 0 warns', async () => {
  await page.fill('#f-url-url', LINKS[2]);
  await page.fill('#px-input', '1000'); await page.press('#px-input', 'Tab');
  await page.click('.dtab[data-tab="advanced"]');
  let last = -1;
  for (const pct of [0, 4, 10, 20]) {
    await H.setRange(page, 'margin', pct);
    await page.waitForTimeout(400); // the preview and its warnings follow a moment later
    const img = H.pixels(await H.download(page, 'png'));
    const b = H.borderPx(img) / img.width;
    assert.ok(b > last, `margin ${pct}% drew a border of ${(b * 100).toFixed(1)}%`);
    if (pct >= 4) assert.ok(Math.abs(b - pct / 100) < 0.012, `margin ${pct}% drew ${(b * 100).toFixed(1)}%`);
    const warned = (await page.isVisible('#warn')) && (await page.textContent('#warn')).includes('no margin');
    assert.equal(warned, pct === 0, `margin ${pct}%: warning`);
    last = b;
  }
  await H.setRange(page, 'margin', 4);
  assert.deepEqual(page.errors, []);
});
