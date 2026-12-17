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
const shapes = (s) => NEIGHBOURS.map(n => R.dotPath(s, 0, 0, 10, 10, n)).join('|');

test('every dot style has its own shape', () => {
  const square = shapes('square');
  for (const s of ids(D.CATALOGUE.dotStyles).filter(s => s !== 'square')) assert.notEqual(shapes(s), square, s);
});

test('every corner frame and corner center style has its own shape', () => {
  const g = [0, 10, 20, 30, 40, 50, 60, 70]; // an eye's 8 grid lines, 10 apart
  const frame = R.eyeFramePath('square', g, g, 10, 'tl');
  for (const s of ids(D.CATALOGUE.eyeFrames).filter(s => s !== 'square')) assert.notEqual(R.eyeFramePath(s, g, g, 10, 'tl'), frame, s);
  const ball = R.eyeBallPath('square', g, g, 10, 'tl');
  for (const s of ids(D.CATALOGUE.eyeBalls).filter(s => s !== 'square')) assert.notEqual(R.eyeBallPath(s, g, g, 10, 'tl'), ball, s);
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

test('the renderer draws the Design margin as a share of the image', () => {
  const model = R.buildMatrix('https://example.com/a-link', 'M');
  const L = R.layout(model, D.renderOptions(D.defaults(), null), 1000);
  // modules land on whole pixels, which moves the border by at most a quarter pixel per dot
  assert.ok(Math.abs(L.ox - 1000 * D.LIMITS.margin.dflt / 100) <= model.n / 4 + 1, 'border ' + L.ox);
  assert.ok(Number.isInteger(L.cell));
  assert.equal(R.layout(model, { margin: 4 }, 1000).margin, 4, 'callers can still ask for a number of dots');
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

test('in images every module is the same whole number of pixels, and the border takes the rest', () => {
  const model = R.buildMatrix('https://example.com/size-test', 'M'); // 29 modules
  for (const W of [64, 80, 95, 300, 720, 777, 1024, 2048]) {
    const L = R.layout(model, D.renderOptions(D.defaults(), null), W);
    if (W >= 300) assert.ok(Number.isInteger(L.cell), `${W}px: modules ${L.cell.toFixed(2)} px`);
    if (!Number.isInteger(L.cell)) continue; // a tiny image where rounding would shrink the code too much
    const g = R.grid(L, true);
    for (const lines of [g.x, g.y]) {
      lines.forEach(v => assert.ok(Number.isInteger(v), W + 'px: edge at ' + v));
      for (let i = 1; i < lines.length; i++) assert.equal(lines[i] - lines[i - 1], L.cell, `${W}px: uneven modules`);
    }
    assert.ok(L.cell / (W / (model.n + 2 * L.margin)) >= 0.8, `${W}px: the code shrank by more than a fifth`);
  }
  // when rounding would shrink the code by more than a fifth, it isn't done
  assert.equal(R.layout(model, { margin: 4 }, 95).cell, 95 / 37);
  // no quiet zone: nowhere to put leftover pixels, so the code keeps its exact size
  assert.equal(R.layout(model, { margin: 0 }, 80).cell, 80 / 29);
  // vector output keeps the exact lines
  const L = R.layout(model, { margin: 4 }, 95);
  assert.equal(R.grid(L, false).x[3], L.ox + 3 * L.cell);
});
