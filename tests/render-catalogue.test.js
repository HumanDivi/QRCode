// Every style the Design module offers must have a shape in the renderer, and nothing more.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

globalThis.window = globalThis;
globalThis.qrcode = require('../vendor/qrcode-generator.js');
globalThis.QRDesign = require('../js/design.js');
require('../js/render.js');
const D = globalThis.QRDesign, R = globalThis.QRRender;
const ids = pairs => pairs.map(p => p[0]);
// a lone dot and a dot inside a vertical run: each style must differ from square in at least one
const NEIGHBOURS = [{ t: false, r: false, b: false, l: false }, { t: true, r: false, b: true, l: false }];
const shapes = (s) => NEIGHBOURS.map(n => R.dotPath(s, 0, 0, 10, n)).join('|');

test('every dot style has its own shape', () => {
  const square = shapes('square');
  for (const s of ids(D.CATALOGUE.dotStyles).filter(s => s !== 'square')) assert.notEqual(shapes(s), square, s);
});

test('every corner frame and corner center style has its own shape', () => {
  const frame = R.eyeFramePath('square', 0, 0, 10, 'tl');
  for (const s of ids(D.CATALOGUE.eyeFrames).filter(s => s !== 'square')) assert.notEqual(R.eyeFramePath(s, 0, 0, 10, 'tl'), frame, s);
  const ball = R.eyeBallPath('square', 0, 0, 10, 'tl');
  for (const s of ids(D.CATALOGUE.eyeBalls).filter(s => s !== 'square')) assert.notEqual(R.eyeBallPath(s, 0, 0, 10, 'tl'), ball, s);
});

test('the renderer knows exactly the frames in the catalogue', () => {
  assert.deepEqual([...R.FRAME_STYLES].sort(), ids(D.CATALOGUE.frames).sort());
});

test('every template renders to SVG', () => {
  const model = R.buildMatrix('https://example.com', 'M');
  for (const t of D.TEMPLATES) {
    // frame text is measured with a canvas, which Node doesn't have
    const d = D.update(D.withTemplate(D.defaults(), t.name), { frame: { text: '' } });
    const svg = R.toSVG(model, D.renderOptions(d, null), 400);
    assert.match(svg, /^<svg [^>]*>.*<\/svg>$/s, t.name);
  }
});

test('the renderer uses the Design quiet zone default', () => {
  const model = R.buildMatrix('hi', 'L');
  const L = R.layout(model, {}, 1000);
  assert.equal(L.margin, D.LIMITS.margin.dflt);
  assert.equal(R.layout(model, D.renderOptions(D.defaults(), null), 1000).cell, L.cell);
});

test('SVG can carry a printed size, with the height following the frame', () => {
  const model = R.buildMatrix('hi', 'L');
  const plain = R.toSVG(model, D.renderOptions(D.defaults(), null), 500);
  assert.match(plain, /width="500" height="500"/);
  const framed = D.update(D.defaults(), { frame: { style: 'pill', text: '' } });
  const L = R.layout(model, D.renderOptions(framed, null), 1000);
  const svg = R.toSVG(model, D.renderOptions(framed, null), 500, { width: 5, unit: 'cm' });
  const h = +svg.match(/height="([\d.]+)cm"/)[1];
  assert.match(svg, /width="5cm"/);
  assert.ok(Math.abs(h - 5 * L.H / L.T) < 0.01, String(h));
  assert.match(R.toSVG(model, D.renderOptions(D.defaults(), null), 500, { width: 5, unit: 'px"><x' }), /width="500"/);
});

test('dots behind a logo: kept, cleared in a box, or cleared around the logo outline', () => {
  const model = R.buildMatrix('https://example.com/a-longer-link-for-more-dots', 'H');
  const src = 'data:image/png;base64,AA';
  // a round logo: visible pixels inside a circle
  const w = 32, on = [];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) on.push(Math.hypot(x + 0.5 - w / 2, y + 0.5 - w / 2) < w / 2 ? 1 : 0);
  const round = { src, aspect: 1, mask: { w, h: w, on } };
  const full = { src, aspect: 1, mask: { w, h: w, on: on.map(() => 1) } };
  const dots = (clear, img) => {
    const d = D.update(D.withLogo(D.defaults(), { icon: 'wifi' }), { logo: { clear, size: 0.3 } });
    return (R.toSVG(model, D.renderOptions(d, img), 400).match(/<path d="([^"]*)" fill="#111827"\/>/)[1].match(/M/g) || []).length;
  };
  const none = dots('none', round), box = dots('box', round), shape = dots('shape', round);
  assert.ok(box < shape && shape < none, `${box} < ${shape} < ${none}`);
  const tight = dots('shape', full);
  assert.ok(box < tight && tight < shape, `a fully opaque logo clears a box just tighter than White box: ${box} < ${tight} < ${shape}`);
  assert.equal(dots('shape', { src, aspect: 1 }), box, 'no outline falls back to a box');
  assert.equal(dots('shape', { src, aspect: 1, mask: { w: 2, h: 2, on: [1] } }), box, 'a broken outline is ignored');
});

test('small images get whole-pixel modules so their edges stay sharp', () => {
  const model = R.buildMatrix('https://example.com/size-test', 'M'); // 29 modules + 8 quiet zone
  assert.equal(model.n, 29);
  const four = D.update(D.defaults(), { margin: 4 });
  const L = R.layout(model, D.renderOptions(four, null), 80); // 2.16 px a module
  assert.equal(L.cell, 2);
  assert.ok(Number.isInteger(L.ox) && Number.isInteger(L.oy));
  assert.ok(L.ox >= 4 * 2, 'the leftover pixels go into the quiet zone');
  // no quiet zone: nowhere to put leftover pixels, so the code keeps its exact size
  assert.equal(R.layout(model, D.renderOptions(D.update(four, { margin: 0 }), null), 80).cell, 80 / 29);
  // when rounding down would shrink the code by more than a fifth, it isn't done
  assert.equal(R.layout(model, D.renderOptions(four, null), 95).cell, 95 / 37);
  // big images: the code shrinks by under a module
  const big = R.layout(model, D.renderOptions(four, null), 1024);
  assert.ok(1024 / 37 - big.cell < 1 && Number.isInteger(big.cell));
});
