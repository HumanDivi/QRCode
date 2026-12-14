// Tests for the Logo image module (js/logo.js). Run with: npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logo.js');

// a w x h image filled with bg, with a filled circle of fg in the middle (and an optional hole of bg)
function image(w, h, bg, fg, hole) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2), i = (y * w + x) * 4;
    const c = r < Math.min(w, h) * 0.35 && !(hole && r < Math.min(w, h) * 0.12) ? fg : bg;
    data.set(c, i);
  }
  return { width: w, height: h, data };
}
const WHITE = [255, 255, 255, 255], RED = [220, 30, 40, 255], NAVY = [20, 30, 80, 255], CLEAR = [0, 0, 0, 0];
const alphaAt = (img, x, y) => img.data[(y * img.width + x) * 4 + 3];

test('analyse tells a solid, transparent or busy background apart', () => {
  assert.deepEqual(L.analyse(image(40, 40, WHITE, RED)), { background: 'solid', color: [255, 255, 255], light: true });
  const navy = L.analyse(image(40, 40, NAVY, WHITE));
  assert.equal(navy.background, 'solid');
  assert.equal(navy.light, false);
  assert.equal(L.analyse(image(40, 40, CLEAR, RED)).background, 'transparent');
  // a striped border has no single background color
  const busy = image(40, 40, WHITE, RED);
  for (let x = 0; x < 40; x += 2) busy.data.set(NAVY, x * 4), busy.data.set(NAVY, (39 * 40 + x) * 4);
  for (let y = 0; y < 40; y += 2) busy.data.set(NAVY, y * 40 * 4), busy.data.set(NAVY, (y * 40 + 39) * 4);
  assert.equal(L.analyse(busy).background, 'none');
  // a photo or texture whose edge only averages out to one grey is not a solid background
  const photo = image(40, 40, WHITE, RED);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40 * 40; i++) { const v = 128 + Math.round((rnd() - 0.5) * 70); photo.data.set([v, v + 8, v - 8, 255], i * 4); }
  assert.equal(L.analyse(photo).background, 'none');
  // but JPEG-style noise on a plain off-white background still is
  const jpegish = image(40, 40, WHITE, RED);
  for (let i = 0; i < 40 * 40; i++) if (jpegish.data[i * 4 + 1] > 200) { const v = 245 + Math.round((rnd() - 0.5) * 12); jpegish.data.set([v, v, v, 255], i * 4); }
  assert.equal(L.analyse(jpegish).background, 'solid');
  assert.equal(L.analyse(null).background, 'none');
});

test('removing the background clears it, keeps the logo and the holes inside it', () => {
  const src = image(60, 60, WHITE, RED, true);
  const out = L.removeBackground(src);
  assert.equal(alphaAt(out, 0, 0), 0);
  assert.equal(alphaAt(out, 59, 59), 0);
  assert.equal(alphaAt(out, 30 - 15, 30), 255);   // the red ring
  assert.equal(alphaAt(out, 30, 30), 255);        // the white hole inside the ring is not connected to the edge
  assert.equal(alphaAt(src, 0, 0), 255, 'the input is not changed');
  assert.equal(L.analyse(out).background, 'transparent');
});

test('the outline marks where the logo is visible', () => {
  const m = L.outline(L.removeBackground(image(128, 64, WHITE, RED)), 32);
  assert.deepEqual([m.w, m.h], [32, 16]);
  assert.equal(m.on.length, 32 * 16);
  assert.equal(m.on[0], 0);                 // corner: background
  assert.equal(m.on[8 * 32 + 16], 1);       // centre: logo
  assert.equal(L.outline({ width: 2, height: 2, data: new Uint8ClampedArray(3) }), null);
});

test('bounds finds the visible part of a logo, so empty margins can be cut off', () => {
  // 100 x 40, transparent, with a solid block from x 10..39 and y 5..24: off to the left and top
  const w = 100, h = 40, data = new Uint8ClampedArray(w * h * 4);
  for (let y = 5; y < 25; y++) for (let x = 10; x < 40; x++) data.set([200, 30, 30, 255], (y * w + x) * 4);
  data.set([0, 0, 0, 20], (35 * w + 90) * 4); // a faint speck stays invisible
  assert.deepEqual(L.bounds({ width: w, height: h, data }), { x: 10, y: 5, w: 30, h: 20 });
  assert.equal(L.bounds({ width: 2, height: 2, data: new Uint8ClampedArray(16) }), null, 'nothing visible');
  assert.equal(L.bounds({ width: 2, height: 2, data: new Uint8ClampedArray(3) }), null, 'not an image');
  const cut = L.bounds(L.removeBackground(image(128, 64, WHITE, RED)));
  assert.ok(Math.abs(cut.x + cut.w / 2 - 64) <= 1 && Math.abs(cut.y + cut.h / 2 - 32) <= 1, 'a centred circle stays centred');
});
