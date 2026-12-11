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
