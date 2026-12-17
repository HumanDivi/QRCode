// Logos of every kind, uploaded like a person would: is the background read right, removed
// when it should be, is the logo centred, and does the code still scan with every option?
// The test logos are drawn here, so no real logo is needed. Run with: npm run test:browser
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers.js');

// name, how to draw it (in the page), file type, the background the app should find, removed straight away?
const LOGOS = [
  ['mark on white', 'whiteMark', 'image/jpeg', 'solid', true],
  ['wordmark on white, 2.3:1', 'wordmark', 'image/png', 'solid', true],
  ['banner on white, 5:1', 'banner', 'image/png', 'solid', true],
  ['transparent circle', 'transparent', 'image/png', 'transparent', false],
  ['tall, transparent, 1:3', 'tall', 'image/png', 'transparent', false],
  ['white mark on blue', 'onBlue', 'image/png', 'solid', false],
  ['photo', 'photo', 'image/jpeg', 'none', false]
];

// Draws a test logo and returns it as a data URL. Logos are magenta so they can be found in a code.
function draw(kind, type) {
  const M = '#e0119d', sizes = { wordmark: [600, 260], banner: [570, 115], tall: [120, 360] };
  const [w, h] = sizes[kind] || [400, 400];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  const bg = { whiteMark: '#fff', wordmark: '#fff', banner: '#fff', onBlue: '#1d4ed8' }[kind];
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.fillStyle = M; x.font = 'bold 110px Arial';
  if (kind === 'whiteMark' || kind === 'transparent') { x.beginPath(); x.arc(200, 200, 130, 0, 7); x.fill(); }
  if (kind === 'wordmark') { x.fillText('ACME CO', 30, 130); x.font = '32px Arial'; x.fillText('Makers of fine things', 34, 190); }
  if (kind === 'banner') { x.beginPath(); x.arc(58, 58, 45, 0, 7); x.fill(); x.font = 'bold 40px Arial'; x.fillText('NORTH REGION HUB', 130, 52); x.font = '30px Arial'; x.fillText('innovation network', 130, 94); }
  if (kind === 'tall') { x.fillRect(20, 20, 80, 320); }
  if (kind === 'onBlue') { x.fillStyle = '#fff'; x.fillRect(120, 120, 160, 160); }
  if (kind === 'photo') {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#87b5e8'); g.addColorStop(1, '#3d6b2a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(${Math.random() * 255 | 0},${Math.random() * 255 | 0},${Math.random() * 255 | 0},.35)`; x.fillRect(Math.random() * w, Math.random() * h, 4, 4); }
  }
  return c.toDataURL(type, 0.95);
}

let site, browser, page;
test.before(async () => { site = await H.serve(); browser = await H.launch(); page = await H.openApp(browser, site); await page.click('.dtab[data-tab="logo"]'); });
test.after(async () => { await browser.close(); site.close(); });

async function upload(kind, type) {
  const url = await page.evaluate(`(${draw})(${JSON.stringify(kind)}, ${JSON.stringify(type)})`);
  const buffer = Buffer.from(url.split(',')[1], 'base64');
  await page.setInputFiles('#logo-file', { name: kind + (type === 'image/png' ? '.png' : '.jpg'), mimeType: type, buffer });
  await page.waitForFunction(() => FreeQR.state.design.logo.kind === 'upload' && FreeQR.logoInfo(), null, { timeout: 8000 });
  await page.waitForTimeout(300);
}

// the box around the magenta logo in a downloaded image
function magenta(img) {
  let x0 = img.width, x1 = -1, y0 = img.height, y1 = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
    const i = (y * img.width + x) * 4, d = img.data;
    if (d[i] > 150 && d[i + 1] < 90 && d[i + 2] > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? null : { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

test('each logo is read right, and a light background is removed straight away', async () => {
  for (const [name, kind, type, bg, removed] of LOGOS) {
    await upload(kind, type);
    const info = await page.evaluate(() => FreeQR.logoInfo());
    assert.equal(info.background, bg, name + ': background');
    assert.equal(await page.evaluate(() => FreeQR.state.design.logo.removeBg), removed, name + ': removed straight away');
    assert.equal(await page.isVisible('#logo-removebg-row'), bg === 'solid', name + ': the remove switch is offered only for a solid background');
    if (removed) assert.match(await page.textContent('#logo-cur-note'), /removed/i, name);
    // a logo you can see through never starts in a white box
    if (bg === 'transparent' || removed) assert.notEqual(await page.evaluate(() => FreeQR.state.design.logo.clear), 'box', name);
  }
  assert.deepEqual(page.errors, []);
});

test('every logo scans and is centred, at every size and option, with short and long links', async () => {
  const bad = [];
  for (const [name, kind, type] of LOGOS) {
    await upload(kind, type);
    for (const link of ['google.com', 'https://example.com/events/annual-symposium-2027/registration?utm_source=qr&utm_medium=print']) {
      await page.fill('#f-url-url', link);
      for (const size of [16, 32]) {
        await H.setRange(page, 'logo-size', size);
        for (const mode of ['none', 'shape', 'box']) {
          await page.click(`#logo-clear [data-value="${mode}"]`);
          const want = await page.evaluate(() => FreeQR.currentPayload());
          const label = `${name}, ${link.length} chars, ${size}%, ${mode}`;
          if (await H.scanState(page) !== 'ok') bad.push(label + ': in-app test scan failed');
          const img = H.pixels(await H.download(page, 'png'));
          if (H.decode(img) !== want) bad.push(label + ': ZXing could not read it');
          const m = kind === 'photo' || kind === 'onBlue' ? null : magenta(img);
          if (m && (Math.abs(m.cx - img.width / 2) > img.width * 0.01 || Math.abs(m.cy - img.height / 2) > img.height * 0.01)) bad.push(`${label}: logo off centre at ${m.cx},${m.cy}`);
        }
      }
    }
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(page.errors, []);
});

test('a wide logo is drawn as big as is safe, not as a thin strip', async () => {
  await page.fill('#f-url-url', 'https://example.com/events/annual-symposium-2027/registration');
  await upload('banner', 'image/png');
  await H.setRange(page, 'logo-size', 32);
  await page.click('#logo-clear [data-value="shape"]');
  const img = H.pixels(await H.download(page, 'png'));
  const m = magenta(img);
  // a 5:1 banner capped at 32% of the width would be about 6% of it tall
  assert.ok(m.h / img.height > 0.075, `banner only ${(m.h / img.height * 100).toFixed(1)}% tall`);
});
