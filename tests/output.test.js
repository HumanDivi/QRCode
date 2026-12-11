// Tests for the Output size module (js/output.js). Run with: npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('../js/output.js');

test('defaults are valid and sanitize repairs anything', () => {
  assert.deepEqual(O.sanitize(O.defaults()), O.defaults());
  for (const raw of [null, undefined, 'x', [], {}, { mode: 'huge', px: -5, unit: 'mm', size: 'big', dpi: 333 }]) {
    const o = O.sanitize(raw);
    assert.ok(['px', 'print'].includes(o.mode));
    assert.ok(o.px >= O.LIMITS.px.min && o.px <= O.LIMITS.px.max);
    assert.ok(O.LIMITS.dpi.includes(o.dpi));
    assert.ok(['cm', 'in'].includes(o.unit));
  }
});

test('older saved sizes (a plain number of pixels) still load', () => {
  assert.equal(O.sanitize(2048).px, 2048);
  assert.equal(O.sanitize('512').px, 512);
  assert.equal(O.sanitize(99999).px, O.LIMITS.px.max);
});

test('pixel mode uses the exact number typed', () => {
  assert.equal(O.pixels({ mode: 'px', px: 777 }), 777);
  assert.equal(O.pixels({ mode: 'px', px: 10 }), O.LIMITS.px.min);
});

test('print mode turns a physical width and DPI into pixels', () => {
  assert.equal(O.pixels({ mode: 'print', unit: 'in', size: 2, dpi: 300 }), 600);
  assert.equal(O.pixels({ mode: 'print', unit: 'cm', size: 2.54, dpi: 300 }), 300);
  assert.equal(O.pixels({ mode: 'print', unit: 'cm', size: 5, dpi: 600 }), 1181);
  assert.equal(O.inches({ mode: 'print', unit: 'cm', size: 5.08 }), 2);
  assert.equal(O.inches({ mode: 'px', px: 900, dpi: 300 }), 3);
});

test('a print size beyond the pixel limit is capped and reported', () => {
  const o = { mode: 'print', unit: 'cm', size: 50, dpi: 600 };
  assert.equal(O.pixels(o), O.LIMITS.px.max);
  assert.equal(O.clamped(o), true);
  assert.equal(O.clamped({ mode: 'print', unit: 'cm', size: 5, dpi: 300 }), false);
});

test('switching units keeps the same physical width', () => {
  const o = O.update({ mode: 'print', unit: 'cm', size: 5.08 }, { unit: 'in' });
  assert.equal(o.unit, 'in');
  assert.equal(o.size, 2);
  assert.equal(O.update(o, { unit: 'cm' }).size, 5.1);
});

test('describe shows pixels, and the printed size in print mode', () => {
  assert.equal(O.describe({ mode: 'px', px: 1024 }), '1024 × 1024 px');
  assert.equal(O.describe({ mode: 'px', px: 1000 }, 1.26), '1000 × 1260 px');
  assert.equal(O.describe({ mode: 'print', unit: 'in', size: 2, dpi: 300 }), '600 × 600 px · 2 × 2 in at 300 DPI');
});

test('warns when a print is too small for its modules', () => {
  // 33 modules across -> 16.5 mm, but never less than 2 cm
  assert.equal(O.minPrintWidth({ unit: 'cm' }, 33), 2);
  assert.equal(O.minPrintWidth({ unit: 'cm' }, 57), 2.9);
  assert.equal(O.tooSmallToPrint({ mode: 'print', unit: 'cm', size: 1.5 }, 33), true);
  assert.equal(O.tooSmallToPrint({ mode: 'print', unit: 'cm', size: 2 }, 33), false);
  assert.equal(O.tooSmallToPrint({ mode: 'px', px: 64 }, 33), false);
});

test('SVG gets physical width and height only in print mode', () => {
  assert.equal(O.svgSize({ mode: 'px' }), null);
  assert.deepEqual(O.svgSize({ mode: 'print', unit: 'cm', size: 5 }, 1.2), { width: '5cm', height: '6cm' });
});
