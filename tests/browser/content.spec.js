// Every kind of code, every one-click style and every frame, made the way a person would, then
// downloaded and read back with ZXing. Run with: npm run test:browser
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('./helpers.js');

const CASES = [
  ['url', { url: 'example.com/menu?table=4' }],
  ['text', { text: 'Hello from anywhere · こんにちは · Grüße' }],
  ['wifi', { ssid: 'Café Guest', password: 'p@ss;word', enc: 'WPA' }],
  ['vcard', { first: 'Ana', last: 'García', mobile: '+34 600 123 456', email: 'ana@example.com', org: 'Studio, Ltd', city: 'Madrid', country: 'Spain' }],
  ['email', { to: 'hello@example.com', subject: 'Hi there', body: 'Line one' }],
  ['sms', { number: '+44 20 7946 0958', message: 'Table 4 ready' }],
  ['phone', { number: '+81 3-1234-5678' }],
  ['whatsapp', { number: '+55 11 91234 5678', message: 'Olá!' }],
  ['location', { lat: '-33.8568', lng: '151.2153', format: 'apple' }],
  ['event', { summary: 'Launch party', start: '2027-01-20T18:00', end: '2027-01-20T21:00', location: 'Berlin' }],
  ['crypto', { coin: 'bitcoin', address: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', amount: '0.001' }],
  ['app', { store: 'google', app: 'com.example.app' }],
  ['social', { network: 'bluesky', user: '@jay.bsky.social' }],
  ['pay', { app: 'paypal', user: 'jdoe', amount: '12.50', currency: 'EUR' }],
  ['pay', { app: 'cashapp', user: '$jane', amount: '5' }],
  ['pay', { app: 'link', user: 'buy.stripe.com/test_123' }]
];

let site, browser, page;
test.before(async () => { site = await H.serve(); browser = await H.launch(); page = await H.openApp(browser, site); });
test.after(async () => { await browser.close(); site.close(); });

test('every kind of code scans, as PNG and JPG', async () => {
  const bad = [];
  for (const [type, fields] of CASES) {
    await page.click(`.type-btn[data-type="${type}"]`);
    for (const [k, v] of Object.entries(fields)) {
      const sel = `#f-${type}-${k}`;
      if (await page.$eval(sel, el => el.tagName) === 'SELECT') await page.selectOption(sel, v); else await page.fill(sel, v);
    }
    const want = await page.evaluate(() => FreeQR.currentPayload());
    assert.ok(want, type + ': no content');
    if (await H.scanState(page) !== 'ok') bad.push(`${type}: the in-app test scan failed`);
    for (const fmt of ['png', 'jpg']) {
      const got = H.decode(H.pixels(await H.download(page, fmt)));
      if (got !== want) bad.push(`${type}${fields.app ? ':' + fields.app : ''} ${fmt}: read ${JSON.stringify(got).slice(0, 60)}`);
    }
  }
  await page.click('[data-format="png"]');
  assert.deepEqual(bad, []);
  assert.deepEqual(page.errors, []);
});

test('every one-click style and every frame scans, with short and long links', async () => {
  await page.click('.type-btn[data-type="url"]');
  const tpls = await page.$$eval('#templates .tpl', els => els.length);
  const frames = await page.$$eval('#frame-styles .opt', els => els.map(e => e.dataset.value));
  const bad = [];
  for (const link of ['google.com', 'example.com/a-longer-link/with/a-path?and=query&more=1234567890']) {
    await page.fill('#f-url-url', link);
    for (let i = 0; i < tpls; i++) {
      await page.click(`#templates .tpl >> nth=${i}`);
      const want = await page.evaluate(() => FreeQR.currentPayload());
      if (H.decode(H.pixels(await H.download(page, 'png'))) !== want) bad.push(`style ${i + 1} with ${link}`);
    }
    await page.click('.dtab[data-tab="frame"]');
    for (const fr of frames) {
      await page.click(`#frame-styles .opt[data-value="${fr}"]`);
      const want = await page.evaluate(() => FreeQR.currentPayload());
      if (H.decode(H.pixels(await H.download(page, 'png'))) !== want) bad.push(`frame ${fr} with ${link}`);
      if (await H.scanState(page) !== 'ok') bad.push(`frame ${fr} with ${link}: in-app test scan failed`);
    }
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(page.errors, []);
});

test('the style pickers draw without errors', async () => {
  for (const tab of await page.$$eval('.dtab', els => els.map(e => e.dataset.tab))) await page.click(`.dtab[data-tab="${tab}"]`);
  const thumbs = await page.$$eval('#dot-styles svg path, #eye-frames svg path, #eye-balls svg path', els => els.map(e => e.getAttribute('d')));
  assert.ok(thumbs.length >= 10, 'style thumbnails missing');
  for (const d of thumbs) assert.ok(d && !/NaN|undefined/.test(d), 'broken thumbnail path: ' + d);
  assert.deepEqual(page.errors, []);
});
