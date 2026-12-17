// What a person sees should not jump around when only the link changes: the border, where the
// code sits, and how big the logo is. These tests change the link length (and so the number of
// dots) across every frame and several image sizes, and check those stay put.
// Run with: npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
globalThis.qrcode = require('../vendor/qrcode-generator.js');
globalThis.QRDesign = require('../js/design.js');
require('../js/render.js');
const D = globalThis.QRDesign, R = globalThis.QRRender;

// links from 1 to 300 characters: QR versions 1 to about 13
const LINKS = [1, 10, 20, 30, 45, 60, 80, 100, 130, 160, 200, 250, 300].map(n => 'https://e.co/' + 'x'.repeat(n));
const FRAMES = D.CATALOGUE.frames.map(f => f[0]);
const WIDTHS = [300, 720, 1024, 2048];
const SRC = 'data:image/png;base64,AAAA';

function models(ec) { return LINKS.map(t => R.buildMatrix(t, ec)); }
// the white border between the edge of the code's square and its first dots, in pixels
function border(L) { return L.ox - L.qx; }

test('the border is the same share of the image for any link, at every frame and size', () => {
  for (const frame of FRAMES) for (const pct of [0, D.LIMITS.margin.dflt, 10, 20]) {
    const d = D.update(D.defaults(), { margin: pct, frame: { style: frame } });
    const o = D.renderOptions(d, null);
    for (const W of WIDTHS) for (const m of models('M')) {
      const L = R.layout(m, o, W), b = border(L);
      // the share of the image, unless that is under the minimum number of dots
      const exact = Math.max(L.W * pct / 100, o.minMargin * L.W / (m.n + 2 * o.minMargin));
      // giving every module the same whole number of pixels moves it by at most a quarter
      // pixel per dot, or half a pixel per dot where rounding up could go under the minimum
      // (framed codes, which keep 2 dots, and small images)
      const minBinds = o.minMargin > 1 || o.minMargin * L.W / (m.n + 2 * o.minMargin) > L.W * pct / 100 * 0.8;
      const slack = (minBinds || W < 720 ? m.n / 2 : m.n / 4) + 1;
      assert.ok(Math.abs(b - exact) <= slack, `${frame} ${pct}% ${W}px v${m.version}: border ${b.toFixed(1)} px, want ${exact.toFixed(1)} (±${slack.toFixed(0)})`);
      assert.ok(b >= 0.8 * o.minMargin * L.cell - 1e-6, `${frame} ${pct}% ${W}px v${m.version}: border ${(b / L.cell).toFixed(2)} dots, under the minimum`);
      if (W >= 720 && L.margin > 0) assert.ok(Number.isInteger(L.cell), `${frame} ${pct}% ${W}px v${m.version}: modules ${L.cell.toFixed(2)} px`);
    }
  }
});

test('in the preview the border is exactly the same share of the image for any link', () => {
  for (const frame of FRAMES) for (const pct of [D.LIMITS.margin.dflt, 10, 20]) {
    const o = D.renderOptions(D.update(D.defaults(), { margin: pct, frame: { style: frame } }), null);
    const shares = [];
    for (const m of models('M')) {
      const W = R.crispWidth(m, o, 720), L = R.layout(m, o, W);
      assert.ok(Number.isInteger(L.cell), `${frame} ${pct}% v${m.version}: preview modules ${L.cell} px`);
      assert.ok(Math.abs(W - 720) <= 720 * 0.15, `${frame} v${m.version}: preview ${W} px wide`);
      const exact = Math.max(L.W * pct / 100, o.minMargin * L.W / (m.n + 2 * o.minMargin));
      assert.ok(Math.abs(border(L) - exact) < 0.51, `${frame} ${pct}% v${m.version}: preview border ${border(L)} px, want ${exact.toFixed(2)}`);
      if (exact > o.minMargin * L.cell + 1e-6) shares.push(border(L) / L.W);
    }
    assert.ok(shares.length >= 5, `${frame} ${pct}%: only ${shares.length} links where the share applies`);
    const spread = Math.max(...shares) - Math.min(...shares);
    assert.ok(spread < 0.002, `${frame} ${pct}%: preview border changes by ${(spread * 100).toFixed(2)}% of the width with the link`);
  }
});

test('the default border scans: at least 1 dot, and 2 next to a framed border', () => {
  for (const frame of FRAMES) {
    const o = D.renderOptions(D.update(D.defaults(), { frame: { style: frame } }), null);
    for (const m of models('H')) for (const W of WIDTHS) {
      const L = R.layout(m, o, W);
      assert.ok(L.margin >= (['bottom', 'top', 'outline'].includes(frame) ? 2 : 1) - 1e-9, `${frame} v${m.version} ${W}px: ${L.margin.toFixed(2)} dots`);
    }
  }
});

test('the code is centred in its square, for every frame, size and link', () => {
  for (const frame of FRAMES) {
    const o = D.renderOptions(D.update(D.defaults(), { frame: { style: frame } }), null);
    for (const m of models('M')) for (const W of WIDTHS) {
      const L = R.layout(m, o, W);
      const side = m.n * L.cell;
      assert.ok(Math.abs(L.ox + side / 2 - (L.qx + L.W / 2)) <= 0.5, `${frame} v${m.version} ${W}px: off centre across`);
      assert.ok(Math.abs(L.oy + side / 2 - (L.qy + L.W / 2)) <= 0.5, `${frame} v${m.version} ${W}px: off centre down`);
      assert.ok(L.ox >= L.qx - 1e-9 && L.ox + side <= L.qx + L.W + 1e-9, `${frame} v${m.version} ${W}px: code outside its square`);
    }
  }
});

// the logo's box as drawn in the SVG
function logoBox(m, design, aspect, W) {
  const svg = R.toSVG(m, D.renderOptions(design, { src: SRC, aspect }), W);
  const tag = svg.match(/<image [^>]*>/);
  assert.ok(tag, 'no logo drawn');
  const v = k => +tag[0].match(new RegExp(' ' + k + '="([-\\d.]+)"'))[1];
  return { x: v('x'), y: v('y'), w: v('width'), h: v('height') };
}

test('a logo keeps the same share of the code for any link, until the code is too small for it', () => {
  for (const aspect of [1, 2.3, 5, 1 / 3]) for (const size of [0.16, 0.22, 0.32]) {
    const d = D.update(D.withLogo(D.defaults(), { src: SRC }), { logo: { size } });
    const shares = [];
    for (const m of models('H')) {
      const L = R.layout(m, D.renderOptions(d, null), 1024);
      const box = logoBox(m, d, aspect, 1024), code = m.n * L.cell;
      // centred on the code
      assert.ok(Math.abs(box.x + box.w / 2 - (L.ox + code / 2)) < 0.5 && Math.abs(box.y + box.h / 2 - (L.oy + code / 2)) < 0.5, `aspect ${aspect} ${size} v${m.version}: logo off centre`);
      // keeps the picture's shape
      assert.ok(Math.abs(box.w / box.h / aspect - 1) < 0.005, `${box.w}x${box.h} ` + `aspect ${aspect} ${size} v${m.version}: logo stretched`);
      // with the gap cleared around it, it stays inside the timing lines 7 dots in from each edge
      const pad = L.cell * 0.6;
      assert.ok(box.x - pad >= L.ox + 7 * L.cell - 0.01 && box.y - pad >= L.oy + 7 * L.cell - 0.01, `aspect ${aspect} ${size} v${m.version}: logo reaches the timing lines`);
      assert.ok(Math.max(box.w, box.h) <= code * 0.6 + 0.01, `aspect ${aspect} ${size} v${m.version}: logo spans more than 60%`);
      shares.push({ v: m.version, share: (box.w * box.h) / (code * code) });
    }
    // once the code is big enough that nothing limits the logo, its share of the code is the same
    const big = shares.filter(s => s.v >= 7).map(s => s.share);
    const spread = (Math.max(...big) - Math.min(...big)) / Math.max(...big);
    assert.ok(spread < 0.08, `aspect ${aspect} at ${size}: logo area changes by ${(spread * 100).toFixed(0)}% with the link`);
    // and never grows when the code gets smaller
    for (let i = 1; i < shares.length; i++) assert.ok(shares[i].share >= shares[i - 1].share - 0.02, `aspect ${aspect} at ${size}: logo shrank from v${shares[i - 1].v} to v${shares[i].v}`);
  }
});

test('a wide or tall logo is bigger than a thin strip, but hides no more than a square one', () => {
  const m = R.buildMatrix(LINKS[8], 'H');
  for (const size of [0.22, 0.32]) {
    const d = D.update(D.withLogo(D.defaults(), { src: SRC }), { logo: { size } });
    const sq = logoBox(m, d, 1, 1024);
    for (const aspect of [2.3, 5, 1 / 3]) {
      const b = logoBox(m, d, aspect, 1024);
      const short = Math.min(b.w, b.h), strip = sq.w / Math.max(aspect, 1 / aspect);
      assert.ok(short > strip * 1.3, `aspect ${aspect} at ${size}: short side ${short.toFixed(0)} px is barely more than a strip (${strip.toFixed(0)} px)`);
      assert.ok(b.w * b.h <= sq.w * sq.h + 1, `aspect ${aspect} at ${size}: hides more than a square logo`);
    }
  }
});

test('a bigger logo setting never gives a smaller logo', () => {
  for (const m of models('H')) for (const aspect of [1, 3, 0.4]) {
    let last = 0;
    for (let s = D.LIMITS.logoSize.min; s <= D.LIMITS.logoSize.max + 1e-9; s += 0.02) {
      const d = D.update(D.withLogo(D.defaults(), { src: SRC }), { logo: { size: s } });
      const b = logoBox(m, d, aspect, 1024), area = b.w * b.h;
      assert.ok(area >= last - 0.01, `v${m.version} aspect ${aspect}: size ${s.toFixed(2)} drew a smaller logo`);
      last = area;
    }
  }
});

test('the frame label keeps its size whatever the link', () => {
  for (const frame of FRAMES.filter(f => f !== 'none')) {
    const o = D.renderOptions(D.update(D.defaults(), { frame: { style: frame } }), null);
    for (const W of WIDTHS) {
      const bands = models('M').map(m => R.layout(m, o, W).band);
      for (const b of bands) assert.deepEqual(b, bands[0], `${frame} ${W}px: the label band moved with the link`);
    }
  }
});
